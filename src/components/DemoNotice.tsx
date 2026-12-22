'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useLanguage } from '@/context/LanguageContext';
import { DEMO_MODE } from '@/lib/demo-mode';
import { PUBLIC_DEMO } from '@/lib/public-demo';

export default function DemoNotice() {
  const { lang } = useLanguage();
  const isAdmin = usePathname()?.startsWith('/admin');
  if (!DEMO_MODE && !PUBLIC_DEMO) return null;
  const ar = lang === 'ar';
  const text = PUBLIC_DEMO
    ? ar
      ? 'ديمو ببيانات تجريبية ترجع لأصلها يوميًا. أصحاب البراند يستخدمون نسختهم الخاصة.'
      : 'Demo with sample data, reset daily. The brand owners run their own private store.'
    : ar
      ? 'نسخة عرض بمنتجات وطلبات تجريبية — الدفع الإلكتروني غير مفعّل.'
      : 'Demo store · Sample products and orders · Online payment is disabled.';
  return (
    <div dir={ar ? 'rtl' : 'ltr'} className={`${isAdmin ? '' : 'mt-16 '}bg-[#ece7de] px-4 py-2 text-center text-xs text-[#4d453c] dark:bg-brand-gray dark:text-offwhite`}>
      {text}{' '}
      {PUBLIC_DEMO && (
        <Link className="inline-block py-1 font-semibold underline underline-offset-2" href={isAdmin ? '/' : '/admin/login'}>
          {isAdmin ? (ar ? 'افتح المتجر' : 'Open the store') : ar ? 'جرّب لوحة الشركاء' : 'Try the partner dashboard'}
        </Link>
      )}
    </div>
  );
}
