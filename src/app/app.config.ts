import { ApplicationConfig, provideBrowserGlobalErrorListeners, provideZoneChangeDetection } from '@angular/core';
import { LUCIDE_ICONS, LucideIconProvider, ArrowLeft, ArrowRight, Banknote, BookOpen, Building2, Calendar, ChartColumn, Check, ChevronDown, ChevronLeft, ChevronRight, CircleAlert, ClipboardList, Clock, CreditCard, Eye, Funnel, House, IdCard, Info, Lock, LogOut, Mail, Map, MapPin, Menu, Phone, Plus, Search, ShieldCheck, SquarePen, Sun, Trash2, TriangleAlert, User, Users, X, Zap } from 'lucide-angular';
import { provideRouter } from '@angular/router';

import { routes } from './app.routes';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { loggingInterceptor } from './core/interceptors/logging.interceptor';
import { authInterceptor } from './core/interceptors/auth.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes),
    { provide: LUCIDE_ICONS, multi: true, useValue: new LucideIconProvider({ ArrowLeft, ArrowRight, Banknote, BookOpen, Building2, Calendar, ChartColumn, Check, ChevronDown, ChevronLeft, ChevronRight, CircleAlert, ClipboardList, Clock, CreditCard, Eye, Funnel, House, IdCard, Info, Lock, LogOut, Mail, Map, MapPin, Menu, Phone, Plus, Search, ShieldCheck, SquarePen, Sun, Trash2, TriangleAlert, User, Users, X, Zap }) },
    provideHttpClient(
      withFetch(),
      withInterceptors([
      // loggingInterceptor,
        authInterceptor
      ]))
  ]
};
