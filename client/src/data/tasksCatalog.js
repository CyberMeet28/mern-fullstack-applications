import {
    CheckSquare,
    ShieldCheck,
    FileText,
    ShoppingBag,
    Wallet,
    StickyNote,
    Users,
    UserCog,
    GraduationCap,
    MessageSquare,
    BookOpen,
    Star,
    CalendarCheck,
    HelpCircle,
    Briefcase
} from "lucide-react";

export const EXISTING_TASKS = [
    {
        number: "01",
        title: "Todo App",
        topic: "CRUD & State",
        description: "Create, complete, edit, and remove daily tasks backed by MongoDB and Express REST routes.",
        route: "/dashboard",
        icon: CheckSquare
    },
    {
        number: "02",
        title: "User Authentication System",
        topic: "JWT & RBAC",
        description: "Inspect active JWT session state, verify protected /auth/me endpoints, and review role permissions.",
        route: "/auth-system",
        icon: ShieldCheck
    },
    {
        number: "03",
        title: "Blog App",
        topic: "Relations & Uploads",
        description: "Browse, search, paginate, publish, and edit posts with Multer image uploads and ownership rules.",
        route: "/blog",
        icon: FileText
    },
    {
        number: "04",
        title: "Mini E-Commerce",
        topic: "Context & Orders",
        description: "Filter products, manage cart context, place verified orders, and manage catalog items as admin.",
        route: "/shop",
        icon: ShoppingBag
    },
    {
        number: "05",
        title: "Expense Tracker with Dashboard",
        topic: "Aggregation & Charts",
        description: "Track income and expenses with date/category filters and MongoDB aggregation charts.",
        route: "/expenses",
        icon: Wallet
    }
];

export const NEW_TASKS = [
    {
        number: "06",
        pdfTask: "PDF Task 1",
        title: "Notes App",
        topic: "Custom Hooks",
        description: "Create, edit, search, and pin important notes using a reusable custom React hook.",
        route: "/notes",
        icon: StickyNote
    },
    {
        number: "07",
        pdfTask: "PDF Task 2",
        title: "Contact Manager",
        topic: "Validation & Errors",
        description: "Store and manage contacts with strict schema validators, inline errors, and centralized error handling.",
        route: "/contacts",
        icon: Users
    },
    {
        number: "08",
        pdfTask: "PDF Task 3",
        title: "User Profile",
        topic: "Multer & Passwords",
        description: "View and update account details, upload a JPG/PNG avatar up to 2 MB, and change your password.",
        route: "/profile",
        icon: UserCog
    },
    {
        number: "09",
        pdfTask: "PDF Task 4",
        title: "Student Management",
        topic: "Roles & Pagination",
        description: "Search, sort, and paginate student records (10 per page) with admin-only write enforcement.",
        route: "/students",
        icon: GraduationCap
    },
    {
        number: "10",
        pdfTask: "PDF Task 5",
        title: "Simple Chat App",
        topic: "Socket.IO Real-Time",
        description: "Exchange real-time messages across tabs with persistent MongoDB history and duplicate prevention.",
        route: "/chat",
        icon: MessageSquare
    },
    {
        number: "11",
        pdfTask: "PDF Task 6",
        title: "Library Management",
        topic: "Populate & Stock",
        description: "Manage book inventory, issue books to students with atomic copy counts, and track returns.",
        route: "/library",
        icon: BookOpen
    },
    {
        number: "12",
        pdfTask: "PDF Task 7",
        title: "Feedback and Rating",
        topic: "MongoDB Aggregation",
        description: "Submit 1 to 5 star ratings with comments, filter reviews, and compute live server averages.",
        route: "/feedback",
        icon: Star
    },
    {
        number: "13",
        pdfTask: "PDF Task 8",
        title: "Event Registration",
        topic: "Seat Limits & Router",
        description: "Explore upcoming events, inspect details, and register with duplicate email and seat limits.",
        route: "/events",
        icon: CalendarCheck
    },
    {
        number: "14",
        pdfTask: "PDF Task 9",
        title: "Quiz App",
        topic: "Server-Side Scoring",
        description: "Answer one question at a time with secure backend answer verification and score calculation.",
        route: "/quiz",
        icon: HelpCircle
    },
    {
        number: "15",
        pdfTask: "PDF Task 10",
        title: "Job Application Tracker",
        topic: "Enums & Filtering",
        description: "Track job applications across Applied, Interview, Selected, and Rejected stages with live counts.",
        route: "/jobs",
        icon: Briefcase
    }
];
