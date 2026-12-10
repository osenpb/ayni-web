import { LUCIDE_ICONS, LucideIconProvider, Target, Telescope, HandHeart, ArrowLeft, ArrowRight, Banknote, BookOpen, Building2, Calendar, ChartColumn, Check, ChevronDown, ChevronLeft, ChevronRight, CircleAlert, ClipboardList, Clock, CreditCard, Eye, Funnel, House, IdCard, Info, Lock, LogOut, Mail, Map, MapPin, Menu, Phone, Plus, Search, ShieldCheck, SquarePen, Sun, Trash2, TriangleAlert, User, Users, X, Zap, Save, BedDouble } from 'lucide-angular';

/** Íconos Lucide que usa la app (solo se empaquetan estos). */
export const ICONOS = { Target, Telescope, HandHeart, ArrowLeft, ArrowRight, Banknote, BookOpen, Building2, Calendar, ChartColumn, Check, ChevronDown, ChevronLeft, ChevronRight, CircleAlert, ClipboardList, Clock, CreditCard, Eye, Funnel, House, IdCard, Info, Lock, LogOut, Mail, Map, MapPin, Menu, Phone, Plus, Search, ShieldCheck, SquarePen, Sun, Trash2, TriangleAlert, User, Users, X, Zap, Save, BedDouble };

/** Proveedor para registrar los íconos en cada componente que usa <lucide-icon>. */
export const PROVEEDOR_ICONOS = { provide: LUCIDE_ICONS, multi: true, useValue: new LucideIconProvider(ICONOS) };
