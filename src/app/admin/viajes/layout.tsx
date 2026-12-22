import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { requireAdmin } from '@/trips/deps';
import { AdminNav } from '@/components/admin/AdminNav'; // REQ-11703

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Gestor de viajes', robots: { index: false, follow: false } };

/** Gestor de viajes propios y de agencias: solo cuentas ADMIN (gate B). */
export default async function TripsAdminLayout({ children }: { children: ReactNode }) {
    if (!(await requireAdmin())) redirect('/admin/entrar?callbackUrl=/admin/viajes');
    return (
        <main className="tp-dark min-h-screen">
            <section className="mx-auto w-full max-w-4xl px-4 py-12">
                <AdminNav actual="/admin/viajes" />
                {children}
            </section>
        </main>
    );
}
