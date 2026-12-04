import type { ShownPolicy } from '@/tours/lib/paid-policy';
import { PaidPolicyNotice } from '../../tours/PaidPolicyNotice';

/**
 * REQ-10922 · Aviso de política de pago de un tour de FREETOUR de pago en el panel de la ficha única (paridad con la
 * plantilla vieja, REQ-10911): reutiliza `PaidPolicyNotice` (OCP) y recibe solo su vista (ISP); null no pinta nada.
 */
export function PaidPolicyPanelNote({ view }: { view: ShownPolicy | null }) {
    if (!view) return null;
    return (
        <div data-politica-pago="freetour" className="mt-3">
            <PaidPolicyNotice policy={view} />
        </div>
    );
}
