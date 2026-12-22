import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { requireAdmin } from '@/trips/deps';
import { AdminNav } from '@/components/admin/AdminNav'; // REQ-11703

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Tarifas de proveedores', robots: { index: false, follow: false } };

/** REQ-1580: solo ADMIN. */
export default async function TarifasLayout({ children }: { children: ReactNode }) {
    if (!(await requireAdmin())) redirect('/admin/entrar?callbackUrl=/admin/tarifas');
    return (
        <main className="tp-dark min-h-screen">
            <section className="mx-auto w-full max-w-4xl px-4 py-12">
                <AdminNav actual="/admin/tarifas" />
                {children}
            </section>
        </main>
    );
}
