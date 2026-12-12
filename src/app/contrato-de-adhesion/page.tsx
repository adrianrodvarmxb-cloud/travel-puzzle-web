import type { Metadata } from 'next';
import { LegalPage } from '@/components/legal/LegalPage';
import { CredencialesAgencia } from '@/components/legal/CredencialesAgencia';
import { CONTRATO_PROFECO_PATH, contratoProfecoMarkup } from '@/legal/lib/credenciales';

// El footer y el WhatsApp leen variables del servidor en cada visita (igual que /terminos).
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Contrato de adhesión registrado ante Profeco',
  description: 'Contrato de adhesión de Mediación para la Prestación de Servicios Turísticos de Travel Puzzle, registrado ante Profeco con el No. 6635-2023. Descárgalo en PDF.',
  alternates: { canonical: CONTRATO_PROFECO_PATH },
};

/** REQ-11242: página propia del contrato con su PDF (dictamen punto 13, REQ-10797), como las agencias MX. */
export default function ContratoAdhesionPage() {
  return <LegalPage eyebrow="TRAVEL PUZZLE · LEGAL" title="Contrato de adhesión registrado ante Profeco" markup={contratoProfecoMarkup()} lead={<CredencialesAgencia lang="es" variant="caja" />} />;
}
