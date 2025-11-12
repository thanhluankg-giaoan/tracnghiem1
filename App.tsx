import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { User, Role, Quiz, QuizAttempt, Question, Class, Student, AnswerOption, QuestionType, MatchingQuestion, MultipleChoiceQuestion, MatchingItem, FillInTheBlankQuestion } from './types';
import { generateQuestions, generateStudents } from './services/geminiService';
import { BrainCircuitIcon, UsersIcon, FileTextIcon, BarChartIcon, CheckCircleIcon, XCircleIcon, ClockIcon, LoaderIcon, LogOutIcon, Trash2Icon, PencilIcon, ArrowRightLeftIcon, BaselineIcon } from './components/icons';

// Mock Data - Dữ liệu mẫu
const MOCK_TEACHER: User = { id: 'teacher-01', name: 'Cô Evelyn Reed', role: Role.Teacher };
const MOCK_STUDENT: User = { id: 'student-01', name: 'Alex Johnson', role: Role.Student };
const MOCK_INITIAL_QUIZZES: Quiz[] = [
    {
        id: 'quiz-1',
        title: 'Giới thiệu về Quang hợp',
        createdBy: 'teacher-01',
        timeLimit: 600,
        code: 'SINH101',
        questions: [
            { id: 'q1', type: QuestionType.MultipleChoice, text: 'Sắc tố chính được sử dụng trong quang hợp là gì?', options: [{id: 'A', text: 'Chất diệp lục'}, {id: 'B', text: 'Carotene'}, {id: 'C', text: 'Xanthophyll'}, {id: 'D', text: 'Anthocyanin'}], correctAnswerId: 'A' },
            { id: 'q2', type: QuestionType.MultipleChoice, text: 'Khí nào được giải phóng như một sản phẩm phụ của quá trình quang hợp?', options: [{id: 'A', text: 'Carbon Dioxide'}, {id: 'B', text: 'Oxy'}, {id: 'C', text: 'Nitơ'}, {id: 'D', 'text': 'Hydro'}], correctAnswerId: 'B' }
        ]
    }
];
const MOCK_CLASSES: Class[] = [
    { id: 'class-1', name: 'Sinh học lớp 10A', teacherId: 'teacher-01' },
    { id: 'class-2', name: 'Vật lý lớp 11B', teacherId: 'teacher-01' },
];
const MOCK_STUDENTS: Student[] = [
    { id: 'student-101', name: 'Nguyễn Văn An', classId: 'class-1' },
    { id: 'student-102', name: 'Trần Thị Bích', classId: 'class-1' },
    { id: 'student-103', name: 'Lê Minh Cường', classId: 'class-1' },
    { id: 'student-201', name: 'Phạm Thị Dung', classId: 'class-2' },
];

const QUIZZES_STORAGE_KEY = 'ai-quizmaster-pro-quizzes';
const ATTEMPTS_STORAGE_KEY = 'ai-quizmaster-pro-attempts';
const CLASSES_STORAGE_KEY = 'ai-quizmaster-pro-classes';
const STUDENTS_STORAGE_KEY = 'ai-quizmaster-pro-students';


// --- App State Context ---
interface AppContextType {
    user: User | null;
    quizzes: Quiz[];
    attempts: QuizAttempt[];
    classes: Class[];
    students: Student[];
    login: (role: Role) => void;
    logout: () => void;
    addQuiz: (quiz: Quiz) => void;
    deleteQuiz: (quizId: string) => void;
    findQuizByCode: (code: string) => Quiz | undefined;
    submitAttempt: (attempt: QuizAttempt) => void;
    addClass: (newClass: Class) => void;
    addStudentsToClass: (classId: string, studentNames: string[]) => void;
    deleteClass: (classId: string) => void;
    deleteStudent: (studentId: string) => void;
    deleteAttempt: (attemptId: string) => void;
}

const AppContext = React.createContext<AppContextType | null>(null);

const useAppContext = () => {
    const context = React.useContext(AppContext);
    if (!context) throw new Error("useAppContext must be used within an AppProvider");
    return context;
};

// --- Main App Component ---
export default function App() {
    const [user, setUser] = useState<User | null>(null);
    
    // State Initialization from LocalStorage
    const [quizzes, setQuizzes] = useState<Quiz[]>(() => {
        try {
            const stored = localStorage.getItem(QUIZZES_STORAGE_KEY);
            return stored ? JSON.parse(stored) : MOCK_INITIAL_QUIZZES;
        } catch (error) {
            console.error("Lỗi khi tải bài kiểm tra từ localStorage", error);
            return MOCK_INITIAL_QUIZZES;
        }
    });

    const [attempts, setAttempts] = useState<QuizAttempt[]>(() => {
         try {
            const stored = localStorage.getItem(ATTEMPTS_STORAGE_KEY);
            if (!stored) return [];
            return JSON.parse(stored).map((a: any) => ({ ...a, answers: new Map(a.answers) }));
        } catch (error) {
            console.error("Lỗi khi tải các lần làm bài từ localStorage", error);
            return [];
        }
    });

    const [classes, setClasses] = useState<Class[]>(() => {
        try {
            const stored = localStorage.getItem(CLASSES_STORAGE_KEY);
            return stored ? JSON.parse(stored) : MOCK_CLASSES;
        } catch (error) {
            console.error("Lỗi khi tải lớp học từ localStorage", error);
            return MOCK_CLASSES;
        }
    });

    const [students, setStudents] = useState<Student[]>(() => {
        try {
            const stored = localStorage.getItem(STUDENTS_STORAGE_KEY);
            return stored ? JSON.parse(stored) : MOCK_STUDENTS;
        } catch (error) {
            console.error("Lỗi khi tải học sinh từ localStorage", error);
            return MOCK_STUDENTS;
        }
    });

    const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(null);
    const [activeAttempt, setActiveAttempt] = useState<QuizAttempt | null>(null);
    const [quizForIdentification, setQuizForIdentification] = useState<Quiz | null>(null);
    const [identifiedStudent, setIdentifiedStudent] = useState<Student | null>(null);
    
    // Persist State to LocalStorage
    useEffect(() => {
        try { localStorage.setItem(QUIZZES_STORAGE_KEY, JSON.stringify(quizzes)); }
        catch (error) { console.error("Lỗi khi lưu bài kiểm tra vào localStorage", error); }
    }, [quizzes]);

    useEffect(() => {
        try {
            const serializable = attempts.map(a => ({ ...a, answers: Array.from(a.answers.entries()) }));
            localStorage.setItem(ATTEMPTS_STORAGE_KEY, JSON.stringify(serializable));
        } catch (error) { console.error("Lỗi khi lưu các lần làm bài vào localStorage", error); }
    }, [attempts]);

    useEffect(() => {
        try { localStorage.setItem(CLASSES_STORAGE_KEY, JSON.stringify(classes)); }
        catch (error) { console.error("Lỗi khi lưu lớp học vào localStorage", error); }
    }, [classes]);

    useEffect(() => {
        try { localStorage.setItem(STUDENTS_STORAGE_KEY, JSON.stringify(students)); }
        catch (error) { console.error("Lỗi khi lưu học sinh vào localStorage", error); }
    }, [students]);


    // App Logic
    const login = (role: Role) => setUser(role === Role.Teacher ? MOCK_TEACHER : MOCK_STUDENT);
    const logout = () => {
        setUser(null);
        setActiveQuiz(null);
        setActiveAttempt(null);
        setQuizForIdentification(null);
        setIdentifiedStudent(null);
    };

    const addQuiz = (quiz: Quiz) => setQuizzes(prev => [...prev, quiz]);
    
    const deleteQuiz = useCallback((quizId: string) => {
        if (window.confirm('Bạn có chắc chắn muốn xóa bài kiểm tra này không? Thao tác này sẽ xóa tất cả kết quả liên quan và không thể hoàn tác.')) {
            setQuizzes(prev => prev.filter(q => q.id !== quizId));
            setAttempts(prev => prev.filter(a => a.quizId !== quizId));
        }
    }, []);

    const findQuizByCode = (code: string) => quizzes.find(q => q.code.toUpperCase() === code.toUpperCase());
    
    const submitAttempt = (attempt: QuizAttempt) => {
        setAttempts(prev => [...prev, attempt]);
        setActiveAttempt(attempt);
        setActiveQuiz(null);
    };
    
    const handleCodeVerified = (quiz: Quiz) => {
        setQuizForIdentification(quiz);
    };

    const handleStudentIdentified = (quiz: Quiz, student: Student) => {
        setQuizForIdentification(null);
        setIdentifiedStudent(student);
        setActiveQuiz(quiz);
        setActiveAttempt(null);
    };


    const handleBackToDashboard = () => {
        setActiveQuiz(null);
        setActiveAttempt(null);
        setIdentifiedStudent(null);
        setQuizForIdentification(null);
    };

    const addClass = (newClass: Class) => {
        setClasses(prev => [...prev, newClass]);
    };

    const addStudentsToClass = (classId: string, studentNames: string[]) => {
        const newStudents: Student[] = studentNames.map(name => ({
            id: `student-${Date.now()}-${Math.random()}`,
            name,
            classId,
        }));
        setStudents(prev => [...prev, ...newStudents]);
    };
    
    const deleteClass = useCallback((classId: string) => {
        setClasses(prev => prev.filter(c => c.id !== classId));
        setStudents(prev => prev.filter(s => s.classId !== classId));
    }, []);

    const deleteStudent = useCallback((studentId: string) => {
        setStudents(prev => prev.filter(s => s.id !== studentId));
    }, []);
    
    const deleteAttempt = useCallback((attemptId: string) => {
        if (window.confirm('Bạn có chắc chắn muốn xóa kết quả này không? Thao tác này không thể hoàn tác.')) {
            setAttempts(prev => prev.filter(a => a.id !== attemptId));
        }
    }, []);


    const contextValue = useMemo(() => ({
        user, quizzes, attempts, classes, students, login, logout, addQuiz, deleteQuiz, findQuizByCode, submitAttempt, addClass, addStudentsToClass, deleteClass, deleteStudent, deleteAttempt
    }), [user, quizzes, attempts, classes, students, deleteClass, deleteStudent, deleteAttempt, deleteQuiz]);

    const renderContent = () => {
        if (!user) return <LoginView />;
        if (quizForIdentification) {
            const teacherId = quizForIdentification.createdBy;
            const availableClasses = classes.filter(c => c.teacherId === teacherId);
            const teacherClassIds = availableClasses.map(c => c.id);
            const availableStudents = students.filter(s => teacherClassIds.includes(s.classId));
            
            return <StudentIdentificationView 
                quiz={quizForIdentification} 
                onIdentified={handleStudentIdentified} 
                onBack={() => setQuizForIdentification(null)}
                availableClasses={availableClasses}
                availableStudents={availableStudents}
            />;
        }
        if (activeQuiz && identifiedStudent) return <QuizTaker quiz={activeQuiz} student={identifiedStudent} onFinish={submitAttempt} />;
        if (activeAttempt) {
            const quiz = quizzes.find(q => q.id === activeAttempt.quizId);
            return quiz ? <ResultsPage attempt={activeAttempt} quiz={quiz} onBack={handleBackToDashboard} /> : <div>Lỗi: Không tìm thấy bài kiểm tra.</div>;
        }
        if (user.role === Role.Teacher) return <TeacherDashboard />;
        if (user.role === Role.Student) return <StudentDashboard onCodeVerified={handleCodeVerified} />;
        return null;
    };

    return (
        <AppContext.Provider value={contextValue}>
            <div className="min-h-screen bg-slate-100 dark:bg-slate-900 text-slate-800 dark:text-slate-200 font-sans">
                {renderContent()}
            </div>
        </AppContext.Provider>
    );
}

// --- Views / "Pages" ---

function LoginView() {
    const { login } = useAppContext();
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [loginError, setLoginError] = useState('');

    const handleTeacherLogin = (e: React.FormEvent) => {
        e.preventDefault();
        if (username === 'admin' && password === 'Admin@123') {
            login(Role.Teacher);
            setLoginError('');
        } else {
            setLoginError('Tên đăng nhập hoặc mật khẩu không đúng.');
        }
    };

    return (
        <div className="flex items-center justify-center min-h-screen">
            <div className="w-full max-w-md p-8 space-y-8 bg-white rounded-2xl shadow-xl dark:bg-slate-800">
                <div className="text-center">
                    <BrainCircuitIcon className="mx-auto h-12 w-12 text-indigo-500" />
                    <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">AI QuizMaster Pro</h1>
                    <p className="mt-2 text-slate-600 dark:text-slate-400">Chọn vai trò của bạn để bắt đầu</p>
                </div>
                
                <form onSubmit={handleTeacherLogin} className="space-y-4">
                     <div>
                        <label
                            htmlFor="username"
                            className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                        >
                           Tên đăng nhập giáo viên
                        </label>
                        <div className="mt-1">
                            <input
                                id="username"
                                name="username"
                                type="text"
                                autoComplete="username"
                                required
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                placeholder="admin"
                                className="w-full px-3 py-2 bg-slate-100 dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-md shadow-sm placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
                            />
                        </div>
                    </div>

                    <div>
                        <label
                            htmlFor="password"
                            className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                        >
                            Mật khẩu
                        </label>
                        <div className="mt-1">
                            <input
                                id="password"
                                name="password"
                                type="password"
                                autoComplete="current-password"
                                required
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="••••••••"
                                className="w-full px-3 py-2 bg-slate-100 dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-md shadow-sm placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
                            />
                        </div>
                    </div>
                    {loginError && <p className="text-sm text-red-500 text-center">{loginError}</p>}
                    <button type="submit" className="w-full flex items-center justify-center gap-3 px-4 py-3 font-semibold text-white bg-indigo-600 rounded-lg shadow-md hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-transform transform hover:scale-105">
                        <UsersIcon className="h-5 w-5"/>
                        Đăng nhập với tư cách Giáo viên
                    </button>
                </form>

                <div className="relative">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-slate-300 dark:border-slate-600" />
                  </div>
                  <div className="relative flex justify-center text-sm">
                    <span className="bg-white dark:bg-slate-800 px-2 text-slate-500 dark:text-slate-400">
                      Hoặc
                    </span>
                  </div>
                </div>

                <div className="flex flex-col">
                    <button onClick={() => login(Role.Student)} className="w-full flex items-center justify-center gap-3 px-4 py-3 font-semibold text-indigo-700 bg-indigo-100 rounded-lg shadow-md hover:bg-indigo-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 dark:bg-slate-700 dark:text-indigo-300 dark:hover:bg-slate-600 transition-transform transform hover:scale-105">
                        <FileTextIcon className="h-5 w-5"/>
                        Đăng nhập với tư cách Học sinh
                    </button>
                </div>
            </div>
        </div>
    );
}

function TeacherDashboard() {
    const { user, logout } = useAppContext();
    const [activeTab, setActiveTab] = useState('quizzes');
    const [viewingAttempt, setViewingAttempt] = useState<{ attempt: QuizAttempt; quiz: Quiz; student: Student } | null>(null);

    const handleViewAttemptDetails = (attempt: QuizAttempt, quiz: Quiz, student: Student) => {
        setViewingAttempt({ attempt, quiz, student });
    };

    const handleBackToResults = () => {
        setViewingAttempt(null);
    };

    const renderTabContent = () => {
        if (viewingAttempt && activeTab === 'results') {
            return <AttemptDetailView 
                attempt={viewingAttempt.attempt}
                quiz={viewingAttempt.quiz}
                student={viewingAttempt.student}
                onBack={handleBackToResults}
            />
        }

        switch (activeTab) {
            case 'quizzes': return <QuizManagementView />;
            case 'classes': return <ClassManagementView />;
            case 'results': return <ResultsView onViewDetails={handleViewAttemptDetails} />;
            default: return null;
        }
    };

    return (
        <div className="flex h-screen">
            <nav className="w-64 bg-white dark:bg-slate-800 shadow-lg p-4 flex flex-col">
                <div className="flex items-center gap-3 mb-8">
                    <BrainCircuitIcon className="h-8 w-8 text-indigo-500"/>
                    <h1 className="text-xl font-bold">QuizMaster Pro</h1>
                </div>
                <ul>
                    <NavItem icon={<FileTextIcon />} label="Bài kiểm tra" active={activeTab === 'quizzes'} onClick={() => { setActiveTab('quizzes'); setViewingAttempt(null); }}/>
                    <NavItem icon={<UsersIcon />} label="Lớp học" active={activeTab === 'classes'} onClick={() => { setActiveTab('classes'); setViewingAttempt(null); }}/>
                    <NavItem icon={<BarChartIcon />} label="Kết quả" active={activeTab === 'results'} onClick={() => { setActiveTab('results'); setViewingAttempt(null); }}/>
                </ul>
                <div className="mt-auto">
                    <div className="border-t border-slate-200 dark:border-slate-700 pt-4">
                        <p className="font-semibold">{user?.name}</p>
                        <p className="text-sm text-slate-500 dark:text-slate-400">{user?.role === Role.Teacher ? 'Giáo viên' : 'Học sinh'}</p>
                    </div>
                     <button onClick={logout} className="w-full mt-4 flex items-center gap-3 px-3 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-md">
                        <LogOutIcon className="h-5 w-5"/>
                        Đăng xuất
                    </button>
                </div>
            </nav>
            <main className="flex-1 p-8 overflow-y-auto">
                {/* FIX: Changed renderContent to renderTabContent */}
                {renderTabContent()}
            </main>
        </div>
    );
}

function QuizManagementView() {
    const { user, quizzes, addQuiz, deleteQuiz } = useAppContext();
    const [isModalOpen, setIsModalOpen] = useState(false);
    const teacherQuizzes = quizzes.filter(q => q.createdBy === user?.id);

    return (
        <>
            <header className="flex justify-between items-center mb-8">
                <h2 className="text-3xl font-bold">Bài kiểm tra của tôi</h2>
                <button onClick={() => setIsModalOpen(true)} className="px-4 py-2 font-semibold text-white bg-indigo-600 rounded-lg shadow-md hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500">
                    + Tạo bài kiểm tra mới
                </button>
            </header>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {teacherQuizzes.map(quiz => (
                    <div key={quiz.id} className="relative group bg-white dark:bg-slate-800 p-6 rounded-lg shadow-md hover:shadow-xl transition-shadow">
                         <button
                            onClick={() => deleteQuiz(quiz.id)}
                            className="absolute top-3 right-3 text-slate-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                            aria-label={`Xóa bài kiểm tra ${quiz.title}`}
                        >
                            <Trash2Icon className="h-5 w-5" />
                        </button>
                        <h3 className="text-xl font-bold pr-8">{quiz.title}</h3>
                        <p className="text-slate-500 dark:text-slate-400 mt-2">{quiz.questions.length} câu hỏi</p>
                        <div className="mt-4 flex justify-between items-center">
                            <span className="px-3 py-1 text-sm font-mono bg-slate-100 dark:bg-slate-700 rounded-full text-indigo-500 dark:text-indigo-300">{quiz.code}</span>
                            <span className="text-sm text-slate-500">{quiz.timeLimit / 60} phút</span>
                        </div>
                    </div>
                ))}
                {teacherQuizzes.length === 0 && <p className="text-slate-500 dark:text-slate-400">Bạn chưa tạo bài kiểm tra nào.</p>}
            </div>
            {isModalOpen && <QuizCreatorModal onClose={() => setIsModalOpen(false)} addQuiz={addQuiz} />}
        </>
    );
}

function ClassManagementView() {
    const { user, classes, students, addClass, deleteClass } = useAppContext();
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [selectedClass, setSelectedClass] = useState<Class | null>(null);
    const teacherClasses = classes.filter(c => c.teacherId === user?.id);

    const handleDelete = (e: React.MouseEvent, classToDelete: Class) => {
        e.stopPropagation();
        if (window.confirm(`Bạn có chắc chắn muốn xóa lớp học "${classToDelete.name}" không? Thao tác này sẽ xóa tất cả học sinh trong lớp và không thể hoàn tác.`)) {
            deleteClass(classToDelete.id);
        }
    };

    if (selectedClass) {
        return <ClassDetailView class={selectedClass} onBack={() => setSelectedClass(null)} />;
    }

    return (
        <>
            <header className="flex justify-between items-center mb-8">
                <h2 className="text-3xl font-bold">Lớp học của tôi</h2>
                <button onClick={() => setIsModalOpen(true)} className="px-4 py-2 font-semibold text-white bg-indigo-600 rounded-lg shadow-md hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500">
                    + Tạo lớp học mới
                </button>
            </header>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {teacherClasses.map(c => {
                    const studentCount = students.filter(s => s.classId === c.id).length;
                    return (
                        <div key={c.id} onClick={() => setSelectedClass(c)} className="relative bg-white dark:bg-slate-800 p-6 rounded-lg shadow-md hover:shadow-xl transition-shadow cursor-pointer group">
                            <button 
                                onClick={(e) => handleDelete(e, c)} 
                                className="absolute top-3 right-3 text-slate-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                                aria-label={`Xóa lớp ${c.name}`}
                            >
                                <Trash2Icon className="h-5 w-5" />
                            </button>
                            <h3 className="text-xl font-bold">{c.name}</h3>
                            <p className="text-slate-500 dark:text-slate-400 mt-2">{studentCount} học sinh</p>
                        </div>
                    );
                })}
                {teacherClasses.length === 0 && <p className="text-slate-500 dark:text-slate-400">Bạn chưa tạo lớp học nào.</p>}
            </div>
            {isModalOpen && <ClassCreatorModal onClose={() => setIsModalOpen(false)} addClass={addClass} />}
        </>
    );
}

function ClassDetailView({ class: currentClass, onBack }: { class: Class, onBack: () => void }) {
    const { students, addStudentsToClass, deleteStudent } = useAppContext();
    const classStudents = students.filter(s => s.classId === currentClass.id);
    
    const handleDeleteStudent = (student: Student) => {
        if (window.confirm(`Bạn có chắc chắn muốn xóa học sinh "${student.name}" không?`)) {
            deleteStudent(student.id);
        }
    };

    return (
        <div>
            <button onClick={onBack} className="mb-6 text-indigo-600 dark:text-indigo-400 hover:underline">
                &larr; Quay lại danh sách lớp học
            </button>
            <h2 className="text-3xl font-bold mb-2">{currentClass.name}</h2>
            <p className="text-slate-500 dark:text-slate-400 mb-8">{classStudents.length} học sinh</p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="bg-white dark:bg-slate-800 p-6 rounded-lg shadow-md">
                    <h3 className="text-xl font-bold mb-4">Danh sách học sinh</h3>
                    <div className="space-y-2 max-h-[calc(100vh-20rem)] overflow-y-auto">
                        {classStudents.length > 0 ? classStudents.map(s => (
                           <div key={s.id} className="flex items-center justify-between p-2 bg-slate-100 dark:bg-slate-700 rounded-md group">
                                <span>{s.name}</span>
                                <button onClick={() => handleDeleteStudent(s)} className="text-slate-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity" aria-label={`Xóa ${s.name}`}>
                                    <Trash2Icon className="h-4 w-4" />
                                </button>
                            </div>
                        )) : <p className="text-slate-500 dark:text-slate-400">Chưa có học sinh nào trong lớp này.</p>}
                    </div>
                </div>
                 <div className="space-y-8">
                    <StudentGenerator classId={currentClass.id} addStudentsToClass={addStudentsToClass} />
                    <ManualStudentAdder classId={currentClass.id} addStudentsToClass={addStudentsToClass} />
                </div>
            </div>
        </div>
    );
}

function StudentGenerator({ classId, addStudentsToClass }: { classId: string, addStudentsToClass: AppContextType['addStudentsToClass'] }) {
    const [topic, setTopic] = useState('');
    const [count, setCount] = useState(10);
    const [isGenerating, setIsGenerating] = useState(false);
    const [error, setError] = useState('');
    const [generatedNames, setGeneratedNames] = useState<string[]>([]);
    
    const handleGenerate = async () => {
        if (!topic.trim()) {
            setError('Vui lòng nhập chủ đề.');
            return;
        }
        setIsGenerating(true);
        setError('');
        setGeneratedNames([]);
        try {
            const names = await generateStudents(topic, count);
            setGeneratedNames(names);
        } catch (err) {
            setError(err instanceof Error ? err.message : "Đã xảy ra lỗi không xác định.");
        } finally {
            setIsGenerating(false);
        }
    };
    
    const handleAddStudents = () => {
        addStudentsToClass(classId, generatedNames);
        setGeneratedNames([]);
        setTopic('');
    };

    return (
        <div className="p-6 border border-dashed border-indigo-400 rounded-lg bg-indigo-50 dark:bg-indigo-900/20">
            <h3 className="font-bold flex items-center gap-2 mb-4 text-xl"><BrainCircuitIcon className="h-6 w-6"/> Tạo học sinh bằng AI</h3>
            <div className="space-y-4">
                <div>
                    <label className="block text-sm font-medium mb-1">Chủ đề lớp học</label>
                    <input type="text" placeholder="ví dụ: Lớp khoa học lớp 10" value={topic} onChange={e => setTopic(e.target.value)} className="w-full px-3 py-2 bg-white dark:bg-slate-700 rounded-md"/>
                </div>
                 <div>
                    <label className="block text-sm font-medium mb-1">Số lượng học sinh</label>
                    <input type="number" value={count} onChange={e => setCount(Number(e.target.value))} className="w-full px-3 py-2 bg-white dark:bg-slate-700 rounded-md"/>
                </div>
                <button onClick={handleGenerate} disabled={isGenerating} className="w-full flex items-center justify-center gap-2 px-4 py-2 font-semibold text-white bg-indigo-600 rounded-lg shadow-md hover:bg-indigo-700 disabled:bg-indigo-400">
                    {isGenerating ? <><LoaderIcon className="h-5 w-5"/> Đang tạo...</> : 'Tạo danh sách'}
                </button>
                {error && <p className="text-red-500 mt-2 text-sm">{error}</p>}
                
                {generatedNames.length > 0 && (
                    <div className="pt-4 border-t border-indigo-200 dark:border-indigo-700">
                        <h4 className="font-semibold mb-2">Học sinh được tạo:</h4>
                        <div className="space-y-1 max-h-40 overflow-y-auto text-sm">
                            {generatedNames.map((name, i) => <p key={i} className="p-1 bg-white dark:bg-slate-700 rounded-sm">{name}</p>)}
                        </div>
                        <button onClick={handleAddStudents} className="mt-3 w-full px-4 py-2 font-semibold text-white bg-green-600 rounded-lg shadow-md hover:bg-green-700">
                            Thêm học sinh vào lớp
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}

function ManualStudentAdder({ classId, addStudentsToClass }: { classId: string, addStudentsToClass: AppContextType['addStudentsToClass'] }) {
    const [studentNames, setStudentNames] = useState('');

    const handleAdd = () => {
        if (!studentNames.trim()) return;

        const names = studentNames
            .split('\n')
            .map(name => name.trim())
            .filter(name => name.length > 0);

        if (names.length > 0) {
            addStudentsToClass(classId, names);
            setStudentNames(''); // Clear the textarea
        }
    };

    return (
        <div className="p-6 bg-white dark:bg-slate-800 rounded-lg shadow-md">
            <h3 className="font-bold flex items-center gap-2 mb-4 text-xl"><UsersIcon className="h-6 w-6"/> Thêm học sinh thủ công</h3>
            <div className="space-y-4">
                <div>
                    <label htmlFor="student-list" className="block text-sm font-medium mb-1">
                        Danh sách tên học sinh
                    </label>
                    <textarea
                        id="student-list"
                        rows={8}
                        value={studentNames}
                        onChange={(e) => setStudentNames(e.target.value)}
                        placeholder="Nhập mỗi tên trên một dòng, hoặc dán danh sách vào đây."
                        className="w-full px-3 py-2 bg-slate-100 dark:bg-slate-700 rounded-md shadow-sm placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
                    />
                     <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Bạn có thể sao chép và dán một danh sách tên, mỗi tên trên một dòng.</p>
                </div>
                <button
                    onClick={handleAdd}
                    disabled={!studentNames.trim()}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2 font-semibold text-white bg-indigo-600 rounded-lg shadow-md hover:bg-indigo-700 disabled:bg-indigo-400"
                >
                    Thêm học sinh
                </button>
            </div>
        </div>
    );
}

interface ResultsViewProps {
    onViewDetails: (attempt: QuizAttempt, quiz: Quiz, student: Student) => void;
}

function ResultsView({ onViewDetails }: ResultsViewProps) {
    const { user, quizzes, attempts, classes, students, deleteAttempt } = useAppContext();

    const teacherQuizzes = useMemo(() => quizzes.filter(q => q.createdBy === user?.id), [quizzes, user]);
    const teacherQuizIds = useMemo(() => teacherQuizzes.map(q => q.id), [teacherQuizzes]);
    const relevantAttempts = useMemo(() => attempts.filter(a => teacherQuizIds.includes(a.quizId)), [attempts, teacherQuizIds]);

    const studentsMap = useMemo(() => new Map(students.map(s => [s.id, s])), [students]);
    const quizzesMap = useMemo(() => new Map(quizzes.map(q => [q.id, q])), [quizzes]);
    const classesMap = useMemo(() => new Map(classes.map(c => [c.id, c])), [classes]);

    const groupedResults = useMemo(() => {
        const result = new Map<string, { classInfo: Class; quizzes: Map<string, { quizInfo: Quiz; attempts: QuizAttempt[] }> }>();
        
        for (const attempt of relevantAttempts) {
            const student = studentsMap.get(attempt.studentId);
            if (!student) continue;

            const classInfo = classesMap.get(student.classId);
            if (!classInfo) continue;

            const quizInfo = quizzesMap.get(attempt.quizId);
            if (!quizInfo) continue;

            if (!result.has(classInfo.id)) {
                result.set(classInfo.id, { classInfo, quizzes: new Map() });
            }
            const classGroup = result.get(classInfo.id)!;

            if (!classGroup.quizzes.has(quizInfo.id)) {
                classGroup.quizzes.set(quizInfo.id, { quizInfo, attempts: [] });
            }
            const quizGroup = classGroup.quizzes.get(quizInfo.id)!;
            
            quizGroup.attempts.push(attempt);
        }
        return Array.from(result.values());
    }, [relevantAttempts, studentsMap, classesMap, quizzesMap]);

    if (relevantAttempts.length === 0) {
        return (
            <div>
                 <header className="flex justify-between items-center mb-8">
                    <h2 className="text-3xl font-bold">Kết quả</h2>
                </header>
                <div className="text-center py-16 bg-white dark:bg-slate-800 rounded-lg shadow-md">
                    <BarChartIcon className="mx-auto h-16 w-16 text-slate-400" />
                    <h3 className="mt-4 text-xl font-semibold">Chưa có kết quả</h3>
                    <p className="mt-1 text-slate-500 dark:text-slate-400">Khi học sinh hoàn thành bài kiểm tra, kết quả của họ sẽ xuất hiện ở đây.</p>
                </div>
            </div>
        );
    }
    
    return (
         <div>
            <header className="flex justify-between items-center mb-8">
                <h2 className="text-3xl font-bold">Kết quả</h2>
            </header>
            <div className="space-y-8">
                {groupedResults.map(({ classInfo, quizzes }) => (
                    <div key={classInfo.id}>
                        <h3 className="text-2xl font-semibold mb-4 border-b pb-2 border-slate-200 dark:border-slate-700">{classInfo.name}</h3>
                        <div className="space-y-6">
                            {Array.from(quizzes.values()).map(({ quizInfo, attempts: quizAttempts }) => (
                                <div key={quizInfo.id} className="bg-white dark:bg-slate-800 p-6 rounded-lg shadow-md">
                                    <h4 className="text-xl font-bold mb-4">{quizInfo.title}</h4>
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left">
                                            <thead className="border-b border-slate-200 dark:border-slate-700">
                                                <tr>
                                                    <th className="p-3">Học sinh</th>
                                                    <th className="p-3">Điểm</th>
                                                    <th className="p-3 text-green-600 dark:text-green-400">Đúng</th>
                                                    <th className="p-3 text-red-600 dark:text-red-400">Sai</th>
                                                    <th className="p-3"></th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {quizAttempts.map(attempt => {
                                                    const student = studentsMap.get(attempt.studentId);
                                                    if (!student) return null;
                                                    const percentage = Math.round((attempt.score / quizInfo.questions.length) * 100);
                                                    const incorrect = quizInfo.questions.length - attempt.score;
                                                    return (
                                                        <tr key={attempt.id} className="border-b border-slate-100 dark:border-slate-700 last:border-b-0">
                                                            <td className="p-3 font-medium">{student.name}</td>
                                                            <td className="p-3 font-semibold">{percentage}%</td>
                                                            <td className="p-3 text-green-600 dark:text-green-400">{attempt.score}</td>
                                                            <td className="p-3 text-red-600 dark:text-red-400">{incorrect}</td>
                                                            <td className="p-3 text-right">
                                                                <button onClick={() => onViewDetails(attempt, quizInfo, student)} className="text-sm font-semibold text-indigo-600 hover:text-indigo-800 dark:text-indigo-400 dark:hover:text-indigo-200">
                                                                    Xem chi tiết
                                                                </button>
                                                                <button onClick={() => deleteAttempt(attempt.id)} className="ml-4 text-slate-400 hover:text-red-500" aria-label={`Xóa kết quả của ${student.name}`}>
                                                                    <Trash2Icon className="h-5 w-5" />
                                                                </button>
                                                            </td>
                                                        </tr>
                                                    )
                                                })}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

interface AttemptDetailViewProps {
    attempt: QuizAttempt;
    quiz: Quiz;
    student: Student;
    onBack: () => void;
}

function AttemptDetailView({ attempt, quiz, student, onBack }: AttemptDetailViewProps) {
    const percentage = Math.round((attempt.score / quiz.questions.length) * 100);

    return (
        <div>
            <button onClick={onBack} className="mb-6 text-indigo-600 dark:text-indigo-400 hover:underline">
                &larr; Quay lại danh sách kết quả
            </button>
            <header className="mb-8">
                <h2 className="text-3xl font-bold">{quiz.title}</h2>
                <p className="text-xl text-slate-600 dark:text-slate-400">Bài làm của {student.name}</p>
                <div className="mt-4 p-4 bg-slate-100 dark:bg-slate-800 rounded-lg flex items-center justify-between">
                    <div>
                        <span className="font-bold text-lg">Tổng điểm: </span>
                        <span className="text-2xl font-bold text-indigo-600 dark:text-indigo-400">{percentage}%</span>
                    </div>
                     <div>
                        <span className="font-semibold">{attempt.score} câu đúng / {quiz.questions.length - attempt.score} câu sai</span>
                    </div>
                </div>
            </header>
            
            <div className="space-y-6">
                {quiz.questions.map((q, index) => {
                    if (q.type === QuestionType.MultipleChoice) {
                        const userAnswerId = attempt.answers.get(q.id) as string;
                        const isCorrect = userAnswerId === q.correctAnswerId;

                        return (
                            <div key={q.id} className={`p-4 rounded-lg bg-white dark:bg-slate-800 shadow-md border-l-4 ${isCorrect ? 'border-green-500' : 'border-red-500'}`}>
                                <div className="flex justify-between items-start">
                                    <p className="font-semibold text-lg">{index + 1}. {q.text}</p>
                                    {isCorrect 
                                        ? <CheckCircleIcon className="h-6 w-6 text-green-500 flex-shrink-0 ml-4" /> 
                                        : <XCircleIcon className="h-6 w-6 text-red-500 flex-shrink-0 ml-4" />
                                    }
                                </div>
                                <div className="mt-4 space-y-2 text-sm">
                                   {q.options.map(option => {
                                       const isSelected = userAnswerId === option.id;
                                       const isTheCorrectAnswer = q.correctAnswerId === option.id;
                                       let optionClass = "flex items-center gap-3 p-2 rounded-md";
                                       if (isTheCorrectAnswer) {
                                            optionClass += " bg-green-100 dark:bg-green-900/50 text-green-800 dark:text-green-300";
                                       } else if (isSelected && !isTheCorrectAnswer) {
                                            optionClass += " bg-red-100 dark:bg-red-900/50 text-red-800 dark:text-red-300";
                                       } else {
                                            optionClass += " bg-slate-100 dark:bg-slate-700";
                                       }

                                       return (
                                           <div key={option.id} className={optionClass}>
                                               <span className="font-bold">{isSelected ? '●' : '○'}</span>
                                               <span>{option.text}</span>
                                           </div>
                                       )
                                   })}
                                </div>
                            </div>
                        );
                    }
                    if (q.type === QuestionType.Matching) {
                        const userPairs = (attempt.answers.get(q.id) || {}) as Record<string, string>;
                        const isFullyCorrect = Object.keys(q.correctPairs).every(promptId => q.correctPairs[promptId] === userPairs[promptId]);

                        return (
                             <div key={q.id} className={`p-4 rounded-lg bg-white dark:bg-slate-800 shadow-md border-l-4 ${isFullyCorrect ? 'border-green-500' : 'border-red-500'}`}>
                                <div className="flex justify-between items-start">
                                    <p className="font-semibold text-lg">{index + 1}. {q.text}</p>
                                     {isFullyCorrect
                                        ? <CheckCircleIcon className="h-6 w-6 text-green-500 flex-shrink-0 ml-4" />
                                        : <XCircleIcon className="h-6 w-6 text-red-500 flex-shrink-0 ml-4" />
                                    }
                                </div>
                                <div className="mt-4 space-y-2 text-sm">
                                    {q.prompts.map(prompt => {
                                        const userMatchId = userPairs[prompt.id];
                                        const correctMatchId = q.correctPairs[prompt.id];
                                        const userMatchText = q.matches.find(m => m.id === userMatchId)?.text || "Chưa trả lời";
                                        const correctMatchText = q.matches.find(m => m.id === correctMatchId)?.text;
                                        const isPairCorrect = userMatchId === correctMatchId;

                                        return (
                                            <div key={prompt.id} className={`p-2 rounded-md grid grid-cols-3 gap-2 items-center ${isPairCorrect ? 'bg-green-100 dark:bg-green-900/30' : 'bg-red-100 dark:bg-red-900/30'}`}>
                                                <div className="font-medium">{prompt.text}</div>
                                                <div className={isPairCorrect ? '' : 'line-through'}>{userMatchText}</div>
                                                {!isPairCorrect && <div className="font-semibold">{correctMatchText}</div>}
                                            </div>
                                        )
                                    })}
                                </div>
                            </div>
                        )
                    }
                    if (q.type === QuestionType.FillInTheBlank) {
                        const userAnswers = (attempt.answers.get(q.id) || []) as string[];
                        const isFullyCorrect = q.correctAnswers.length > 0 && q.correctAnswers.every((correct, i) => userAnswers[i]?.trim().toLowerCase() === correct.trim().toLowerCase());
                
                        return (
                             <div key={q.id} className={`p-4 rounded-lg bg-white dark:bg-slate-800 shadow-md border-l-4 ${isFullyCorrect ? 'border-green-500' : 'border-red-500'}`}>
                                <div className="flex justify-between items-start">
                                    <p className="font-semibold text-lg">{index + 1}. Điền vào chỗ trống:</p>
                                     {isFullyCorrect
                                        ? <CheckCircleIcon className="h-6 w-6 text-green-500 flex-shrink-0 ml-4" />
                                        : <XCircleIcon className="h-6 w-6 text-red-500 flex-shrink-0 ml-4" />
                                    }
                                </div>
                                <div className="mt-4 flex flex-wrap items-baseline gap-x-2 text-lg leading-loose">
                                    {q.questionParts.map((part, i) => (
                                        <React.Fragment key={i}>
                                             <span>{part}</span>
                                             {i < q.correctAnswers.length && (() => {
                                                const userAnswerText = userAnswers[i] || "";
                                                const correctAnswerText = q.correctAnswers[i];
                                                const isBlankCorrect = userAnswerText.trim().toLowerCase() === correctAnswerText.trim().toLowerCase();
                                                return (
                                                    <div className="inline-block">
                                                        <span className={`inline-block px-2 py-1 rounded-md text-base ${isBlankCorrect ? 'bg-green-100 dark:bg-green-900/50' : 'bg-red-100 dark:bg-red-900/50'}`}>
                                                            {userAnswerText || <span className="italic text-slate-400">Trống</span>}
                                                        </span>
                                                        {!isBlankCorrect && <span className="text-sm text-green-600 dark:text-green-400 ml-1">({correctAnswerText})</span>}
                                                    </div>
                                                );
                                            })()}
                                        </React.Fragment>
                                    ))}
                                </div>
                            </div>
                        )
                    }
                    return null;
                })}
            </div>
        </div>
    );
}

interface StudentIdentificationViewProps {
    quiz: Quiz;
    onIdentified: (quiz: Quiz, student: Student) => void;
    onBack: () => void;
    availableClasses: Class[];
    availableStudents: Student[];
}

function StudentIdentificationView({ quiz, onIdentified, onBack, availableClasses, availableStudents }: StudentIdentificationViewProps) {
    const [selectedClassId, setSelectedClassId] = useState('');
    const [selectedStudentId, setSelectedStudentId] = useState('');

    const studentsInClass = availableStudents.filter(s => s.classId === selectedClassId);

    const handleStartQuiz = () => {
        const student = availableStudents.find(s => s.id === selectedStudentId);
        if (student) {
            onIdentified(quiz, student);
        }
    };

    return (
         <div className="flex items-center justify-center min-h-screen">
            <div className="w-full max-w-md p-8 space-y-6 bg-white rounded-2xl shadow-xl dark:bg-slate-800">
                <div className="text-center">
                    <UsersIcon className="mx-auto h-12 w-12 text-indigo-500" />
                    <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">Xác nhận danh tính</h1>
                    <p className="mt-2 text-slate-600 dark:text-slate-400">Chọn lớp và tên của bạn để bắt đầu bài kiểm tra.</p>
                </div>
                
                <div className="space-y-4">
                     <div>
                        <label htmlFor="class-select" className="block text-sm font-medium text-slate-700 dark:text-slate-300">Lớp học</label>
                        <select
                            id="class-select"
                            value={selectedClassId}
                            onChange={(e) => {
                                setSelectedClassId(e.target.value);
                                setSelectedStudentId(''); // Reset student selection
                            }}
                            className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm rounded-md"
                        >
                            <option value="" disabled>-- Chọn lớp của bạn --</option>
                            {availableClasses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                    </div>

                    <div>
                        <label htmlFor="student-select" className="block text-sm font-medium text-slate-700 dark:text-slate-300">Tên của bạn</label>
                         <select
                            id="student-select"
                            value={selectedStudentId}
                            onChange={(e) => setSelectedStudentId(e.target.value)}
                            disabled={!selectedClassId}
                            className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm rounded-md disabled:bg-slate-200 dark:disabled:bg-slate-600"
                        >
                            <option value="" disabled>-- Chọn tên của bạn --</option>
                            {studentsInClass.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                        </select>
                    </div>
                </div>

                <div className="pt-6 flex flex-col gap-3">
                     <button 
                        onClick={handleStartQuiz} 
                        disabled={!selectedClassId || !selectedStudentId}
                        className="w-full flex items-center justify-center gap-3 px-4 py-3 font-semibold text-white bg-indigo-600 rounded-lg shadow-md hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:bg-indigo-400 dark:disabled:bg-indigo-800 transition-colors"
                     >
                        Bắt đầu làm bài
                    </button>
                    <button 
                        onClick={onBack}
                        className="w-full px-4 py-2 font-semibold text-slate-700 dark:text-slate-200 bg-slate-200 dark:bg-slate-600 rounded-lg hover:bg-slate-300 dark:hover:bg-slate-500"
                    >
                        Quay lại
                    </button>
                </div>
            </div>
        </div>
    );
}

function StudentDashboard({ onCodeVerified }: { onCodeVerified: (quiz: Quiz) => void }) {
    const { user, logout, findQuizByCode, attempts } = useAppContext();
    const [quizCode, setQuizCode] = useState('');
    const [error, setError] = useState('');

    const handleJoinQuiz = () => {
        setError('');
        const quiz = findQuizByCode(quizCode);
        if (quiz) {
            onCodeVerified(quiz);
        } else {
            setError('Mã bài kiểm tra không hợp lệ. Vui lòng thử lại.');
        }
    };
    
    return (
        <div className="max-w-4xl mx-auto p-4 sm:p-8">
            <header className="flex justify-between items-center mb-8">
                <div className="flex items-center gap-3">
                    <BrainCircuitIcon className="h-8 w-8 text-indigo-500" />
                    <h1 className="text-2xl font-bold">Bảng điều khiển học sinh</h1>
                </div>
                <div className="flex items-center gap-4">
                    <p className="font-semibold hidden sm:block">{user?.name}</p>
                    <button onClick={logout} className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md">
                        <LogOutIcon className="h-5 w-5"/>
                        <span className="hidden sm:inline">Đăng xuất</span>
                    </button>
                </div>
            </header>

            <div className="bg-white dark:bg-slate-800 p-8 rounded-2xl shadow-xl mb-8">
                <h2 className="text-2xl font-bold mb-4">Tham gia bài kiểm tra</h2>
                <div className="flex flex-col sm:flex-row gap-4">
                    <input 
                        type="text"
                        value={quizCode}
                        onChange={(e) => setQuizCode(e.target.value.toUpperCase())}
                        placeholder="Nhập mã bài kiểm tra"
                        className="flex-grow px-4 py-3 bg-slate-100 dark:bg-slate-700 border-2 border-transparent focus:border-indigo-500 focus:ring-0 rounded-lg outline-none transition"
                    />
                    <button onClick={handleJoinQuiz} className="px-6 py-3 font-semibold text-white bg-indigo-600 rounded-lg shadow-md hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500">
                        Tham gia
                    </button>
                </div>
                {error && <p className="text-red-500 mt-2">{error}</p>}
            </div>

            <div>
                <h2 className="text-2xl font-bold mb-4">Các lần làm bài trước</h2>
                {attempts.length > 0 ? (
                     <div className="space-y-4">
                        <div className="bg-white dark:bg-slate-800 p-4 rounded-lg shadow-md">
                           Bạn đã hoàn thành {attempts.length} bài kiểm tra.
                        </div>
                     </div>
                ) : (
                    <div className="text-center py-8 bg-white dark:bg-slate-800 rounded-lg shadow-md">
                        <p className="text-slate-500 dark:text-slate-400">Chưa có lần làm bài nào.</p>
                    </div>
                )}
            </div>
        </div>
    );
}

function QuizTaker({ quiz, student, onFinish }: { quiz: Quiz, student: Student, onFinish: (attempt: QuizAttempt) => void }) {
    const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
    const [answers, setAnswers] = useState<Map<string, string | Record<string, string> | string[]>>(new Map());
    const [timeLeft, setTimeLeft] = useState(quiz.timeLimit);
    const currentQuestion = quiz.questions[currentQuestionIndex];

    const shuffledMatches = useMemo(() => {
        if (currentQuestion.type === QuestionType.Matching) {
            return [...currentQuestion.matches].sort(() => Math.random() - 0.5);
        }
        return [];
    }, [currentQuestion]);


    React.useEffect(() => {
        const timer = setInterval(() => {
            setTimeLeft(prev => {
                if (prev <= 1) {
                    clearInterval(timer);
                    handleSubmit();
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);
        return () => clearInterval(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const handleSelectAnswer = (questionId: string, optionId: string) => {
        setAnswers(prev => new Map(prev).set(questionId, optionId));
    };

    const handleSelectMatch = (questionId: string, promptId: string, matchId: string) => {
        const currentMatches = (answers.get(questionId) || {}) as Record<string, string>;
        const newMatches = {...currentMatches, [promptId]: matchId};
        setAnswers(prev => new Map(prev).set(questionId, newMatches));
    };

    const handleFillBlankChange = (questionId: string, blankIndex: number, value: string) => {
        const currentAnswers = (answers.get(questionId) || []) as string[];
        const newAnswers = [...currentAnswers];
        newAnswers[blankIndex] = value;
        setAnswers(prev => new Map(prev).set(questionId, newAnswers));
    };

    const handleSubmit = useCallback(() => {
        const score = quiz.questions.reduce((acc, q) => {
            const userAnswer = answers.get(q.id);
            if (q.type === QuestionType.MultipleChoice) {
                return userAnswer === q.correctAnswerId ? acc + 1 : acc;
            }
             if (q.type === QuestionType.Matching) {
                if (typeof userAnswer !== 'object' || userAnswer === null) return acc;
                const correctPairs = q.correctPairs;
                const userPairs = userAnswer as Record<string, string>;
                if (Object.keys(correctPairs).length !== q.prompts.length) return acc; // Ensure all prompts were answered
                const isFullyCorrect = Object.keys(correctPairs).every(
                    promptId => correctPairs[promptId] === userPairs[promptId]
                );
                return isFullyCorrect ? acc + 1 : acc;
            }
            if (q.type === QuestionType.FillInTheBlank) {
                if (!Array.isArray(userAnswer)) return acc;
                const userAnswers = userAnswer as string[];
                if (userAnswers.length !== q.correctAnswers.length) return acc;
                const isFullyCorrect = q.correctAnswers.every(
                    (correctAnswer, i) => userAnswer[i]?.trim().toLowerCase() === correctAnswer.trim().toLowerCase()
                );
                return isFullyCorrect ? acc + 1 : acc;
            }
            return acc;
        }, 0);

        onFinish({
            id: `attempt-${Date.now()}-${student.id}`,
            quizId: quiz.id,
            studentId: student.id,
            answers,
            score,
            timeTaken: quiz.timeLimit - timeLeft,
        });
    }, [answers, onFinish, quiz.id, quiz.questions, quiz.timeLimit, timeLeft, student]);

    
    return (
        <div className="flex flex-col items-center justify-center min-h-screen p-4">
            <div className="w-full max-w-2xl bg-white dark:bg-slate-800 rounded-2xl shadow-xl p-8">
                <header className="flex justify-between items-center mb-6 pb-4 border-b border-slate-200 dark:border-slate-700">
                    <div>
                        <h1 className="text-2xl font-bold">{quiz.title}</h1>
                        <p className="text-slate-500 dark:text-slate-400">Câu hỏi {currentQuestionIndex + 1} trên {quiz.questions.length}</p>
                    </div>
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-red-100 dark:bg-red-900/50 text-red-600 dark:text-red-300 rounded-full">
                        <ClockIcon className="h-5 w-5" />
                        <span className="font-mono font-semibold">{Math.floor(timeLeft / 60)}:{('0' + (timeLeft % 60)).slice(-2)}</span>
                    </div>
                </header>
                
                <main>
                    <h2 className="text-xl font-semibold mb-6">{currentQuestion.text}</h2>
                    {currentQuestion.type === QuestionType.MultipleChoice && (
                        <div className="space-y-4">
                            {currentQuestion.options.map(option => {
                                const selectedOption = answers.get(currentQuestion.id);
                                return (
                                    <button
                                        key={option.id}
                                        onClick={() => handleSelectAnswer(currentQuestion.id, option.id)}
                                        className={`w-full text-left p-4 rounded-lg border-2 transition-all ${
                                            selectedOption === option.id
                                                ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/50 ring-2 ring-indigo-500'
                                                : 'border-slate-300 dark:border-slate-600 hover:border-indigo-400 hover:bg-slate-50 dark:hover:bg-slate-700'
                                        }`}
                                    >
                                        <span className="font-mono font-bold mr-4 text-indigo-600 dark:text-indigo-400">{option.id}</span>
                                        {option.text}
                                    </button>
                                )
                            })}
                        </div>
                    )}
                    {currentQuestion.type === QuestionType.Matching && (
                        <div className="space-y-4">
                            {currentQuestion.prompts.map(prompt => {
                                const currentSelections = (answers.get(currentQuestion.id) || {}) as Record<string, string>;
                                return (
                                <div key={prompt.id} className="grid grid-cols-2 gap-4 items-center">
                                    <div className="p-3 bg-slate-100 dark:bg-slate-700 rounded-md font-medium text-slate-800 dark:text-slate-200">
                                        {prompt.text}
                                    </div>
                                    <select
                                        value={currentSelections[prompt.id] || ""}
                                        onChange={(e) => handleSelectMatch(currentQuestion.id, prompt.id, e.target.value)}
                                        className="w-full px-3 py-2 bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-md focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
                                    >
                                        <option value="" disabled>-- Chọn đáp án --</option>
                                        {shuffledMatches.map(match => (
                                            <option key={match.id} value={match.id}>{match.text}</option>
                                        ))}
                                    </select>
                                </div>
                            )})}
                        </div>
                    )}
                    {currentQuestion.type === QuestionType.FillInTheBlank && (
                        <div className="flex flex-wrap items-baseline gap-x-2 text-xl leading-loose">
                            {currentQuestion.questionParts.map((part, index) => (
                                <React.Fragment key={index}>
                                    <span>{part}</span>
                                    {index < currentQuestion.correctAnswers.length && (
                                        <input 
                                            type="text"
                                            value={((answers.get(currentQuestion.id) as string[])?.[index]) || ''}
                                            onChange={(e) => handleFillBlankChange(currentQuestion.id, index, e.target.value)}
                                            className="inline-block w-40 px-2 py-1 bg-slate-100 dark:bg-slate-700 border-b-2 border-slate-400 dark:border-slate-500 focus:border-indigo-500 focus:outline-none rounded-t-sm"
                                            aria-label={`Blank ${index + 1}`}
                                        />
                                    )}
                                </React.Fragment>
                            ))}
                        </div>
                    )}
                </main>
                
                <footer className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-700 flex justify-between items-center">
                    <button
                        onClick={() => setCurrentQuestionIndex(i => i - 1)}
                        disabled={currentQuestionIndex === 0}
                        className="px-6 py-3 font-semibold text-slate-700 dark:text-slate-200 bg-slate-200 dark:bg-slate-600 rounded-lg shadow-md hover:bg-slate-300 dark:hover:bg-slate-500 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        Câu trước
                    </button>
                    {currentQuestionIndex < quiz.questions.length - 1 ? (
                        <button onClick={() => setCurrentQuestionIndex(i => i + 1)} className="px-6 py-3 font-semibold text-white bg-indigo-600 rounded-lg shadow-md hover:bg-indigo-700">
                            Câu tiếp theo
                        </button>
                    ) : (
                        <button onClick={handleSubmit} className="px-6 py-3 font-semibold text-white bg-green-600 rounded-lg shadow-md hover:bg-green-700">
                            Nộp bài
                        </button>
                    )}
                </footer>
            </div>
        </div>
    );
}

function ResultsPage({ attempt, quiz, onBack }: { attempt: QuizAttempt, quiz: Quiz, onBack: () => void }) {
    const percentage = Math.round((attempt.score / quiz.questions.length) * 100);
    return (
        <div className="flex flex-col items-center justify-center min-h-screen p-4">
            <div className="w-full max-w-2xl bg-white dark:bg-slate-800 rounded-2xl shadow-xl p-8">
                <h1 className="text-3xl font-bold text-center mb-2">Đã hoàn thành bài kiểm tra!</h1>
                <p className="text-center text-slate-500 dark:text-slate-400 mb-8">{quiz.title}</p>

                <div className="text-center mb-8">
                    <p className="text-lg">Điểm của bạn</p>
                    <p className="text-6xl font-bold text-indigo-600 dark:text-indigo-400">{percentage}%</p>
                    <p className="text-slate-600 dark:text-slate-300">Bạn đã trả lời đúng {attempt.score} trên {quiz.questions.length} câu hỏi.</p>
                </div>
                
                <div className="space-y-4 max-h-60 overflow-y-auto pr-2">
                    {quiz.questions.map((q, index) => {
                        const userAnswer = attempt.answers.get(q.id);
                        
                        let isCorrect = false;
                        if (q.type === QuestionType.MultipleChoice && typeof userAnswer === 'string') {
                            isCorrect = userAnswer === q.correctAnswerId;
                        } else if (q.type === QuestionType.Matching && typeof userAnswer === 'object' && userAnswer !== null) {
                            const userPairs = userAnswer as Record<string, string>;
                            isCorrect = Object.keys(q.correctPairs).every(promptId => q.correctPairs[promptId] === userPairs[promptId]);
                        } else if (q.type === QuestionType.FillInTheBlank && Array.isArray(userAnswer)) {
                            const userAnswers = userAnswer as string[];
                            isCorrect = q.correctAnswers.length > 0 && userAnswers.length === q.correctAnswers.length && q.correctAnswers.every(
                                (correct, i) => userAnswers[i]?.trim().toLowerCase() === correct.trim().toLowerCase()
                            );
                        }

                        return (
                            <div key={q.id} className="p-4 rounded-lg bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700">
                                <div className="flex justify-between items-start">
                                    <p className="font-semibold">{index + 1}. {q.text}</p>
                                    {isCorrect ? <CheckCircleIcon className="h-6 w-6 text-green-500 flex-shrink-0 ml-4" /> : <XCircleIcon className="h-6 w-6 text-red-500 flex-shrink-0 ml-4" />}
                                </div>
                                {q.type === QuestionType.MultipleChoice && (
                                    <>
                                        <p className={`mt-2 text-sm ${isCorrect ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                                            Câu trả lời của bạn: {q.options.find(o => o.id === userAnswer)?.text || "Chưa trả lời"}
                                        </p>
                                        {!isCorrect && (
                                            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                                                Đáp án đúng: {q.options.find(o => o.id === q.correctAnswerId)?.text}
                                            </p>
                                        )}
                                    </>
                                )}
                            </div>
                        );
                    })}
                </div>
                
                <div className="mt-8 text-center">
                    <button onClick={onBack} className="px-6 py-3 font-semibold text-white bg-indigo-600 rounded-lg shadow-md hover:bg-indigo-700">
                        Quay lại bảng điều khiển
                    </button>
                </div>
            </div>
        </div>
    );
}

// --- New Component for Manual Question Entry ---
function ManualQuestionForm({ onAddQuestion }: { onAddQuestion: (question: Omit<MultipleChoiceQuestion, 'id'>) => void }) {
    const [text, setText] = useState('');
    const [options, setOptions] = useState<AnswerOption[]>([
        { id: 'A', text: '' },
        { id: 'B', text: '' },
        { id: 'C', text: '' },
        { id: 'D', text: '' }
    ]);
    const [correctAnswerId, setCorrectAnswerId] = useState('');

    const handleOptionChange = (id: string, value: string) => {
        setOptions(prev => prev.map(opt => opt.id === id ? { ...opt, text: value } : opt));
    };

    const resetForm = () => {
        setText('');
        setOptions([
            { id: 'A', text: '' },
            { id: 'B', text: '' },
            { id: 'C', text: '' },
            { id: 'D', text: '' }
        ]);
        setCorrectAnswerId('');
    };

    const handleAdd = () => {
        onAddQuestion({
            type: QuestionType.MultipleChoice,
            text,
            options,
            correctAnswerId
        });
        resetForm();
    };

    const isFormValid = text.trim() && options.every(opt => opt.text.trim()) && correctAnswerId;

    return (
        <div className="p-4 border border-slate-300 dark:border-slate-600 rounded-lg bg-slate-50 dark:bg-slate-900/20">
            <h3 className="font-bold flex items-center gap-2"><PencilIcon className="h-5 w-5" /> Thêm câu hỏi trắc nghiệm</h3>
            <div className="space-y-4 mt-3">
                <textarea
                    placeholder="Nội dung câu hỏi"
                    value={text}
                    onChange={e => setText(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-700 rounded-md"
                    rows={2}
                />
                <div className="space-y-2">
                    {options.map(option => (
                        <div key={option.id} className="flex items-center gap-2">
                            <input
                                type="radio"
                                name="correctAnswer"
                                id={`option-${option.id}`}
                                checked={correctAnswerId === option.id}
                                onChange={() => setCorrectAnswerId(option.id)}
                                className="h-4 w-4 text-indigo-600 focus:ring-indigo-500"
                            />
                            <input
                                type="text"
                                placeholder={`Lựa chọn ${option.id}`}
                                value={option.text}
                                onChange={e => handleOptionChange(option.id, e.target.value)}
                                className="w-full px-3 py-2 bg-white dark:bg-slate-700 rounded-md"
                            />
                        </div>
                    ))}
                </div>
                <button
                    onClick={handleAdd}
                    disabled={!isFormValid}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2 font-semibold text-white bg-green-600 rounded-lg shadow-md hover:bg-green-700 disabled:bg-green-400"
                >
                    Thêm câu hỏi
                </button>
            </div>
        </div>
    );
}

function MatchingQuestionForm({ onAddQuestion }: { onAddQuestion: (question: Omit<MatchingQuestion, 'id'>) => void }) {
    const [text, setText] = useState('');
    const [pairs, setPairs] = useState([{ id: 1, prompt: '', match: ''}]);

    const updatePair = (id: number, field: 'prompt' | 'match', value: string) => {
        setPairs(prev => prev.map(p => p.id === id ? { ...p, [field]: value } : p));
    };

    const addPair = () => setPairs(prev => [...prev, { id: Date.now(), prompt: '', match: '' }]);
    const removePair = (id: number) => setPairs(prev => prev.filter(p => p.id !== id));

    const resetForm = () => {
        setText('');
        setPairs([{ id: 1, prompt: '', match: ''}]);
    };

    const handleAdd = () => {
        const prompts: MatchingItem[] = pairs.map((p, i) => ({ id: `p${i}`, text: p.prompt }));
        const matches: MatchingItem[] = pairs.map((p, i) => ({ id: `m${i}`, text: p.match }));
        const correctPairs: Record<string, string> = pairs.reduce((acc, _, i) => {
            acc[`p${i}`] = `m${i}`;
            return acc;
        }, {} as Record<string, string>);

        onAddQuestion({
            type: QuestionType.Matching,
            text,
            prompts,
            matches,
            correctPairs
        });
        resetForm();
    };

    const isFormValid = text.trim() && pairs.length > 1 && pairs.every(p => p.prompt.trim() && p.match.trim());

    return (
        <div className="p-4 border border-slate-300 dark:border-slate-600 rounded-lg bg-slate-50 dark:bg-slate-900/20">
            <h3 className="font-bold flex items-center gap-2"><ArrowRightLeftIcon className="h-5 w-5" /> Thêm câu hỏi nối cột</h3>
            <div className="space-y-4 mt-3">
                 <textarea
                    placeholder="Hướng dẫn (ví dụ: Nối quốc gia với thủ đô tương ứng)"
                    value={text}
                    onChange={e => setText(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-700 rounded-md"
                    rows={2}
                />
                <div className="space-y-2">
                    <div className="grid grid-cols-10 gap-2 text-sm font-semibold">
                        <div className="col-span-4">Cột A</div>
                        <div className="col-span-1"></div>
                        <div className="col-span-4">Cột B</div>
                    </div>
                    {pairs.map((pair, index) => (
                        <div key={pair.id} className="grid grid-cols-10 gap-2 items-center">
                            <input type="text" placeholder={`Mục ${index + 1}`} value={pair.prompt} onChange={e => updatePair(pair.id, 'prompt', e.target.value)} className="col-span-4 w-full px-3 py-2 bg-white dark:bg-slate-700 rounded-md" />
                            <div className="text-center col-span-1"><ArrowRightLeftIcon className="h-4 w-4 mx-auto text-slate-400"/></div>
                            <input type="text" placeholder={`Đáp án ${index + 1}`} value={pair.match} onChange={e => updatePair(pair.id, 'match', e.target.value)} className="col-span-4 w-full px-3 py-2 bg-white dark:bg-slate-700 rounded-md" />
                            <button onClick={() => removePair(pair.id)} disabled={pairs.length <= 1} className="text-red-500 disabled:text-slate-400">
                                <Trash2Icon className="h-5 w-5"/>
                            </button>
                        </div>
                    ))}
                </div>
                <button onClick={addPair} className="text-sm font-semibold text-indigo-600 hover:underline">+ Thêm cặp</button>

                 <button
                    onClick={handleAdd}
                    disabled={!isFormValid}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2 font-semibold text-white bg-green-600 rounded-lg shadow-md hover:bg-green-700 disabled:bg-green-400"
                >
                    Thêm câu hỏi
                </button>
            </div>
        </div>
    );
}

function FillInTheBlankQuestionForm({ onAddQuestion }: { onAddQuestion: (question: Omit<FillInTheBlankQuestion, 'id'>) => void }) {
    const [text, setText] = useState('');
    const [blanks, setBlanks] = useState<string[]>([]);

    const blankCount = useMemo(() => (text.match(/__/g) || []).length, [text]);

    useEffect(() => {
        setBlanks(currentBlanks => {
            const newBlanks = Array(blankCount).fill('');
            currentBlanks.slice(0, blankCount).forEach((val, i) => {
                newBlanks[i] = val;
            });
            return newBlanks;
        });
    }, [blankCount]);

    const handleAnswerChange = (index: number, value: string) => {
        setBlanks(prev => prev.map((ans, i) => i === index ? value : ans));
    };

    const resetForm = () => {
        setText('');
        setBlanks([]);
    };

    const handleAdd = () => {
        const questionParts = text.split('__');
        const correctAnswers = blanks;

        onAddQuestion({
            type: QuestionType.FillInTheBlank,
            text: text.replace(/__/g, ' [___] '),
            questionParts,
            correctAnswers
        });
        resetForm();
    };

    const isFormValid = text.trim() && blankCount > 0 && blanks.every(b => b.trim());

    return (
        <div className="p-4 border border-slate-300 dark:border-slate-600 rounded-lg bg-slate-50 dark:bg-slate-900/20">
            <h3 className="font-bold flex items-center gap-2"><BaselineIcon className="h-5 w-5" /> Thêm câu hỏi điền khuyết</h3>
            <div className="space-y-4 mt-3">
                <textarea
                    placeholder="Nhập nội dung câu hỏi, sử dụng __ (hai dấu gạch dưới) cho mỗi chỗ trống."
                    value={text}
                    onChange={e => setText(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-700 rounded-md"
                    rows={3}
                />
                {blankCount > 0 && <p className="text-sm font-semibold">Nhập đáp án đúng cho các chỗ trống:</p>}
                <div className="space-y-2">
                    {blanks.map((answer, index) => (
                         <div key={index} className="flex items-center gap-2">
                            <span className="font-mono font-bold text-slate-500">{index + 1}.</span>
                            <input
                                type="text"
                                placeholder={`Đáp án cho chỗ trống ${index + 1}`}
                                value={answer}
                                onChange={e => handleAnswerChange(index, e.target.value)}
                                className="w-full px-3 py-2 bg-white dark:bg-slate-700 rounded-md"
                            />
                        </div>
                    ))}
                </div>
                <button
                    onClick={handleAdd}
                    disabled={!isFormValid}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2 font-semibold text-white bg-green-600 rounded-lg shadow-md hover:bg-green-700 disabled:bg-green-400"
                >
                    Thêm câu hỏi
                </button>
            </div>
        </div>
    );
}


function QuizCreatorModal({ onClose, addQuiz }: { onClose: () => void, addQuiz: (quiz: Quiz) => void }) {
    const { user } = useAppContext();
    const [title, setTitle] = useState('');
    const [timeLimit, setTimeLimit] = useState(10); // in minutes
    const [questions, setQuestions] = useState<Omit<Question, 'id'>[]>([]);
    
    const [aiTopic, setAiTopic] = useState('');
    const [aiCount, setAiCount] = useState(5);
    const [isGenerating, setIsGenerating] = useState(false);
    const [aiError, setAiError] = useState('');
    const [creationMode, setCreationMode] = useState<'ai' | 'manual-mcq' | 'manual-matching' | 'manual-fill-in-the-blank'>('ai');

    const handleGenerateQuestions = async () => {
        if (!aiTopic.trim()) {
            setAiError('Vui lòng nhập chủ đề.');
            return;
        }
        setIsGenerating(true);
        setAiError('');
        try {
            const generated = await generateQuestions(aiTopic, aiCount);
            // FIX: This type was incorrect because generateQuestions was not returning the 'type' property.
            // The fix in geminiService.ts ensures 'generated' has the correct properties to spread.
            const mcqGenerated: Omit<MultipleChoiceQuestion, 'id'>[] = generated.map(q => ({...q, type: QuestionType.MultipleChoice}));
            setQuestions(prev => [...prev, ...mcqGenerated]);
        } catch (error) {
            setAiError(error instanceof Error ? error.message : "Đã xảy ra lỗi không xác định.");
        } finally {
            setIsGenerating(false);
        }
    };

    const handleAddManualQuestion = (question: Omit<Question, 'id'>) => {
        setQuestions(prev => [...prev, question]);
    };
    
    const handleDeleteQuestion = (index: number) => {
        setQuestions(prev => prev.filter((_, i) => i !== index));
    };
    
    const handleCreateQuiz = () => {
        if (!title.trim() || questions.length === 0) return;
        const newQuiz: Quiz = {
            id: `quiz-${Date.now()}`,
            title,
            timeLimit: timeLimit * 60,
            // FIX: Replaced spread syntax with explicit object construction to ensure proper type narrowing.
            // The spread operator was failing to preserve the full type of 'q' after it was narrowed
            // by the switch statement, leading to missing properties.
// FIX: Explicitly cast `q` to its more specific type within each case block. This is necessary because TypeScript's type narrowing for discriminated unions can be unreliable when used with the `Omit` utility type, leading to incorrect type errors.
            questions: questions.map((q, i): Question => {
                const newId = `q-${Date.now()}-${i}`;
                switch(q.type) {
                    case QuestionType.MultipleChoice: {
                        const mcq = q as Omit<MultipleChoiceQuestion, 'id'>;
                        return { 
                            id: newId,
                            type: mcq.type,
                            text: mcq.text,
                            options: mcq.options,
                            correctAnswerId: mcq.correctAnswerId
                        };
                    }
                    case QuestionType.Matching: {
                        const mq = q as Omit<MatchingQuestion, 'id'>;
                        return { 
                            id: newId,
                            type: mq.type,
                            text: mq.text,
                            prompts: mq.prompts,
                            matches: mq.matches,
                            correctPairs: mq.correctPairs
                         };
                    }
                    case QuestionType.FillInTheBlank: {
                        const fbq = q as Omit<FillInTheBlankQuestion, 'id'>;
                        return { 
                            id: newId,
                            type: fbq.type,
                            text: fbq.text,
                            questionParts: fbq.questionParts,
                            correctAnswers: fbq.correctAnswers
                        };
                    }
                }
                // This path should be unreachable if q.type is always a valid QuestionType
                throw new Error("Invalid question type encountered during quiz creation.");
            }),
            createdBy: user!.id,
            code: Math.random().toString(36).substring(2, 8).toUpperCase(),
        };
        addQuiz(newQuiz);
        onClose();
    };
    
    const TabButton = ({ mode, label, icon }: {mode: typeof creationMode, label: string, icon: React.ReactElement}) => (
        <button onClick={() => setCreationMode(mode)} className={`flex-1 flex items-center justify-center gap-2 p-3 text-sm font-semibold border-b-2 ${creationMode === mode ? 'border-indigo-500 text-indigo-600 dark:text-indigo-400' : 'border-transparent text-slate-500 hover:border-slate-300 dark:hover:border-slate-600'}`}>
            {/* FIX: Cast icon to React.ReactElement<any> to allow adding a className prop via cloneElement. */}
            {React.cloneElement(icon as React.ReactElement<any>, { className: 'h-5 w-5' })}
            {label}
        </button>
    );

    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
            <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col">
                <header className="p-6 border-b border-slate-200 dark:border-slate-700">
                    <h2 className="text-2xl font-bold">Tạo bài kiểm tra mới</h2>
                </header>
                <div className="p-6 flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-2 gap-8">
                    {/* Left Column: Inputs */}
                    <div className="flex flex-col gap-6">
                        <div>
                            <label htmlFor="title" className="block text-sm font-medium mb-1">Tiêu đề bài kiểm tra</label>
                            <input type="text" id="title" value={title} onChange={e => setTitle(e.target.value)} className="w-full px-3 py-2 bg-slate-100 dark:bg-slate-700 rounded-md" />
                        </div>
                        <div>
                            <label htmlFor="timeLimit" className="block text-sm font-medium mb-1">Giới hạn thời gian (phút)</label>
                            <input type="number" id="timeLimit" value={timeLimit} onChange={e => setTimeLimit(Number(e.target.value))} className="w-full px-3 py-2 bg-slate-100 dark:bg-slate-700 rounded-md" />
                        </div>

                        <div className="border border-slate-200 dark:border-slate-700 rounded-lg">
                            <div className="flex border-b border-slate-200 dark:border-slate-700">
                                <TabButton mode="ai" label="Tạo bằng AI" icon={<BrainCircuitIcon />} />
                                <TabButton mode="manual-mcq" label="Thêm trắc nghiệm" icon={<PencilIcon />} />
                                <TabButton mode="manual-matching" label="Thêm nối cột" icon={<ArrowRightLeftIcon />} />
                                <TabButton mode="manual-fill-in-the-blank" label="Thêm điền khuyết" icon={<BaselineIcon />} />
                            </div>
                             <div className="p-4">
                                {creationMode === 'ai' && (
                                     <div className="space-y-3">
                                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                            <input type="text" placeholder="Chủ đề (ví dụ: Chiến tranh thế giới thứ hai)" value={aiTopic} onChange={e => setAiTopic(e.target.value)} className="md:col-span-2 px-3 py-2 bg-white dark:bg-slate-700 rounded-md"/>
                                            <input type="number" value={aiCount} onChange={e => setAiCount(Number(e.target.value))} className="px-3 py-2 bg-white dark:bg-slate-700 rounded-md"/>
                                        </div>
                                        <button onClick={handleGenerateQuestions} disabled={isGenerating} className="w-full flex items-center justify-center gap-2 px-4 py-2 font-semibold text-white bg-indigo-600 rounded-lg shadow-md hover:bg-indigo-700 disabled:bg-indigo-400">
                                            {isGenerating ? <><LoaderIcon className="h-5 w-5"/> Đang tạo...</> : 'Tạo'}
                                        </button>
                                        {aiError && <p className="text-red-500 mt-2 text-sm">{aiError}</p>}
                                    </div>
                                )}
                                {creationMode === 'manual-mcq' && <ManualQuestionForm onAddQuestion={handleAddManualQuestion as any} />}
                                {creationMode === 'manual-matching' && <MatchingQuestionForm onAddQuestion={handleAddManualQuestion as any} />}
                                {creationMode === 'manual-fill-in-the-blank' && <FillInTheBlankQuestionForm onAddQuestion={handleAddManualQuestion as any} />}
                            </div>
                        </div>
                    </div>

                     {/* Right Column: Question List */}
                    <div>
                        <h3 className="font-bold mb-2 text-xl">Danh sách câu hỏi ({questions.length})</h3>
                        <div className="space-y-3 h-full max-h-[calc(80vh-12rem)] overflow-y-auto pr-2 bg-slate-100 dark:bg-slate-900/50 p-4 rounded-lg">
                            {questions.length === 0 && (
                                <p className="text-slate-500 text-center py-8">Chưa có câu hỏi nào. Hãy tạo bằng AI hoặc thêm thủ công.</p>
                            )}
                            {questions.map((q, index) => (
                                <div key={index} className="p-3 bg-white dark:bg-slate-800 rounded-md text-sm shadow-sm relative group">
                                     <button 
                                        onClick={() => handleDeleteQuestion(index)} 
                                        className="absolute top-2 right-2 text-slate-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                                        aria-label="Xóa câu hỏi"
                                    >
                                        <Trash2Icon className="h-4 w-4" />
                                    </button>
                                    <div className="flex items-center gap-2">
                                        {(() => {
                                            switch (q.type) {
                                                case QuestionType.MultipleChoice:
                                                    return <span className="text-xs font-semibold bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200 px-2 py-0.5 rounded-full">Trắc nghiệm</span>;
                                                case QuestionType.Matching:
                                                    return <span className="text-xs font-semibold bg-cyan-100 text-cyan-800 dark:bg-cyan-900 dark:text-cyan-200 px-2 py-0.5 rounded-full">Nối cột</span>;
                                                case QuestionType.FillInTheBlank:
                                                    return <span className="text-xs font-semibold bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200 px-2 py-0.5 rounded-full">Điền khuyết</span>
                                                default:
                                                    return null;
                                            }
                                        })()}
                                        <p className="font-semibold pr-6">{index + 1}. {q.text}</p>
                                    </div>
                                    {/* FIX: Using an IIFE with a switch statement to ensure proper type narrowing for the discriminated union, which was failing with a simple ternary. */}
                                    {(() => {
// FIX: Explicitly cast `q` to its narrowed type. The `Omit` utility was preventing TypeScript from automatically narrowing the discriminated union, causing type errors.
                                        switch (q.type) {
                                            case QuestionType.MultipleChoice: {
                                                const mcq = q as Omit<MultipleChoiceQuestion, 'id'>;
                                                return (
                                                    <p className="text-green-600 dark:text-green-400 text-xs mt-1 pl-2">
                                                        Đáp án đúng: {mcq.options.find(o => o.id === mcq.correctAnswerId)?.text}
                                                    </p>
                                                );
                                            }
                                            default:
                                                return null;
                                        }
                                    })()}
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
                <footer className="p-6 border-t border-slate-200 dark:border-slate-700 flex justify-end gap-4">
                    <button onClick={onClose} className="px-4 py-2 font-semibold text-slate-700 dark:text-slate-200 bg-slate-200 dark:bg-slate-600 rounded-lg hover:bg-slate-300 dark:hover:bg-slate-500">Hủy</button>
                    <button onClick={handleCreateQuiz} disabled={!title.trim() || questions.length === 0} className="px-4 py-2 font-semibold text-white bg-indigo-600 rounded-lg shadow-md hover:bg-indigo-700 disabled:bg-indigo-300 dark:disabled:bg-indigo-800">Tạo bài kiểm tra</button>
                </footer>
            </div>
        </div>
    );
}

function ClassCreatorModal({ onClose, addClass }: { onClose: () => void, addClass: (c: Class) => void }) {
    const { user } = useAppContext();
    const [name, setName] = useState('');

    const handleCreate = () => {
        if (!name.trim() || !user) return;
        addClass({
            id: `class-${Date.now()}`,
            name,
            teacherId: user.id,
        });
        onClose();
    };
    
    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
            <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl w-full max-w-md">
                <header className="p-6 border-b border-slate-200 dark:border-slate-700">
                    <h2 className="text-2xl font-bold">Tạo lớp học mới</h2>
                </header>
                <div className="p-6 space-y-4">
                    <label htmlFor="className" className="block text-sm font-medium mb-1">Tên lớp học</label>
                    <input 
                        type="text" 
                        id="className" 
                        value={name} 
                        onChange={e => setName(e.target.value)} 
                        placeholder="ví dụ: Sinh học lớp 10"
                        className="w-full px-3 py-2 bg-slate-100 dark:bg-slate-700 rounded-md" 
                    />
                </div>
                <footer className="p-6 border-t border-slate-200 dark:border-slate-700 flex justify-end gap-4">
                    <button onClick={onClose} className="px-4 py-2 font-semibold text-slate-700 dark:text-slate-200 bg-slate-200 dark:bg-slate-600 rounded-lg hover:bg-slate-300 dark:hover:bg-slate-500">Hủy</button>
                    <button onClick={handleCreate} disabled={!name.trim()} className="px-4 py-2 font-semibold text-white bg-indigo-600 rounded-lg shadow-md hover:bg-indigo-700 disabled:bg-indigo-300">Tạo</button>
                </footer>
            </div>
        </div>
    );
}


// --- Reusable Components ---
interface NavItemProps {
    // FIX: Changed React.ReactNode to React.ReactElement for better type safety with cloneElement
    icon: React.ReactElement;
    label: string;
    active: boolean;
    onClick: () => void;
}

const NavItem: React.FC<NavItemProps> = ({ icon, label, active, onClick }) => {
    return (
        <li className="mb-2">
            <button
                onClick={onClick}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                    active 
                    ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/50 dark:text-indigo-300' 
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
            >
                {/* FIX: Cast icon props to `any` to allow cloning with additional props. */}
                {React.cloneElement(icon as React.ReactElement<any>, { className: 'h-5 w-5' })}
                {label}
            </button>
        </li>
    );
};