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
    Briefcase,
    UtensilsCrossed,
    CalendarClock,
    Link2,
    Building2,
    Receipt,
    Kanban,
    Utensils,
    Share2
} from "lucide-react";

export const EXISTING_TASKS = [
    {
        number: "01",
        title: "Todo App",
        topic: "CRUD",
        description: "Add, edit, complete and delete daily tasks.",
        route: "/dashboard",
        icon: CheckSquare
    },
    {
        number: "02",
        title: "User Authentication",
        topic: "JWT & Roles",
        description: "Check active login session and role details.",
        route: "/auth-system",
        icon: ShieldCheck
    },
    {
        number: "03",
        title: "Blog App",
        topic: "Posts & Images",
        description: "Read, search, create and edit blog posts.",
        route: "/blog",
        icon: FileText
    },
    {
        number: "04",
        title: "Mini E-Commerce",
        topic: "Shop & Orders",
        description: "Browse products, manage cart and place orders.",
        route: "/shop",
        icon: ShoppingBag
    },
    {
        number: "05",
        title: "Expense Tracker",
        topic: "Charts & Summary",
        description: "Track income, expenses and monthly charts.",
        route: "/expenses",
        icon: Wallet
    }
];

export const NEW_TASKS = [
    {
        pdfTask: "PDF Task 1",
        title: "Notes App",
        topic: "Custom Hooks",
        description: "Create, edit, search and pin notes.",
        route: "/notes",
        icon: StickyNote
    },
    {
        pdfTask: "PDF Task 2",
        title: "Contact Manager",
        topic: "Validation",
        description: "Add, search, edit and delete contacts.",
        route: "/contacts",
        icon: Users
    },
    {
        pdfTask: "PDF Task 3",
        title: "User Profile",
        topic: "Avatar Upload",
        description: "Update profile info, photo and password.",
        route: "/profile",
        icon: UserCog
    },
    {
        pdfTask: "PDF Task 4",
        title: "Student Management",
        topic: "Roles & Pagination",
        description: "Search, sort and manage student records.",
        route: "/students",
        icon: GraduationCap
    },
    {
        pdfTask: "PDF Task 5",
        title: "Simple Chat App",
        topic: "Socket.IO",
        description: "Send and receive live chat messages.",
        route: "/chat",
        icon: MessageSquare
    },
    {
        pdfTask: "PDF Task 6",
        title: "Library Management",
        topic: "Books & Issue",
        description: "Manage books, issues and returns.",
        route: "/library",
        icon: BookOpen
    },
    {
        pdfTask: "PDF Task 7",
        title: "Feedback and Rating",
        topic: "Reviews",
        description: "Submit ratings, comments and view averages.",
        route: "/feedback",
        icon: Star
    },
    {
        pdfTask: "PDF Task 8",
        title: "Event Registration",
        topic: "Events",
        description: "Browse events and book available seats.",
        route: "/events",
        icon: CalendarCheck
    },
    {
        pdfTask: "PDF Task 9",
        title: "Quiz App",
        topic: "Quiz & Score",
        description: "Answer questions and check your score.",
        route: "/quiz",
        icon: HelpCircle
    },
    {
        pdfTask: "PDF Task 10",
        title: "Job Application Tracker",
        topic: "Job Status",
        description: "Track job applications and interview status.",
        route: "/jobs",
        icon: Briefcase
    }
];

export const ADVANCED_TASKS = [
    {
        number: "16",
        title: "URL Shortener with Analytics",
        topic: "QR & Click Stats",
        description: "Shorten URLs with custom aliases, QR codes and daily click charts.",
        route: "/shortener",
        icon: Link2
    },
    {
        number: "17",
        title: "Recipe Sharing App",
        topic: "Cloudinary & Ratings",
        description: "Publish recipes, upload photos, rate dishes and save favourites.",
        route: "/recipes",
        icon: UtensilsCrossed
    },
    {
        number: "18",
        title: "Job Portal",
        topic: "Recruiter & Candidate",
        description: "Publish job openings, upload resumes and track hiring status.",
        route: "/job-portal",
        icon: Building2
    },
    {
        number: "19",
        title: "Appointment Booking System",
        topic: "Scheduling & Reminders",
        description: "Browse providers, book time slots, reschedule and manage schedules.",
        route: "/appointments",
        icon: CalendarClock
    },
    {
        number: "21",
        title: "Inventory and Billing System",
        topic: "GST & Transactions",
        description: "Manage SKU stock, generate GST PDF invoices and view sales reports.",
        route: "/inventory",
        icon: Receipt
    },
    {
        number: "22",
        title: "Project Management Tool",
        topic: "Kanban & Socket.IO",
        description: "Organize boards, lists and draggable cards with team collaboration.",
        route: "/boards",
        icon: Kanban
    },
    {
        number: "23",
        title: "Food Delivery App",
        topic: "GeoJSON & Live Map",
        description: "Discover nearby restaurants, order food and track deliveries live.",
        route: "/food-delivery",
        icon: Utensils
    },
    {
        number: "24",
        title: "Social Media App",
        topic: "Feed & Notifications",
        description: "Follow users, share posts, like, comment and get live notifications.",
        route: "/social",
        icon: Share2
    }
];
