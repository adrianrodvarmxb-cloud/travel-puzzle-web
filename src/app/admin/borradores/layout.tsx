import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { requireAdmin } from '@/trips/deps';
import { AdminNav } from '@/components/admin/AdminNav'; // REQ-11703

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Borradores a proveedores', robots: { index: false, follow: false } };

/** REQ-10693: solo ADMIN. */
export default async function BorradoresLayout({ children }: { children: ReactNode }) {
    if (!(await requireAdmin())) redirect('/admin/entrar?callbackUrl=/admin/borradores');
    return (
        <main className="tp-dark min-h-screen">
            <section className="mx-auto w-full max-w-4xl px-4 py-12">
                <AdminNav actual="/admin/borradores" />
                {children}
            </section>
        </main>
    );
}
