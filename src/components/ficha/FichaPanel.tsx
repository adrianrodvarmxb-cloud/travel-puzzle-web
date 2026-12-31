import type React from 'react';
import type { FichaLang } from '@/ficha/lib/model';
import type { PanelView } from '@/ficha/lib/panel-view';
import { PricePanel } from './panel/PricePanel';
import { BookingControl, type BookingControls } from './panel/BookingControl';
import { PaymentNote } from './panel/PaymentNote';
import { TipGuideNote } from './panel/TipGuideNote';
import { PaidPolicyPanelNote } from './panel/PaidPolicyPanelNote';
import { AddToTripButton } from './panel/AddToTripButton';
import { AdvisorLink } from './panel/AdvisorLink';
import { AddToTripForm, type ViajeParaAgregar } from './panel/AddToTripForm';
import type { AddLocator } from '@/cart/lib/add-request';

/**
 * REQ-10859 · Panel de reserva compuesto (plan §3: precio, control de reserva, texto de pago, «Agregar a mi viaje» y
 * ayuda). Solo compone las cinco piezas de `panel/` con la vista que arma `panelView` (REQ-10851): no lee base,
 * banderas ni proveedor (DIP). Los controles llegan registrados por props (OCP); sin el pedido, el asesor (INC-020).
 * REQ-10921: la guía de propina del free tour va bajo el texto de pago. REQ-10922: el aviso de política de pago de FREETOUR (tour de pago) también. «Agregar» sin `onAdd` no pinta nada (el carrito en servidor llega con la ola 10, REQ-10602).
 */
// REQ-11163: con `cart` (qué ficha es) «Agregar» abre fecha y personas y guarda en el carrito en servidor; `onAdd` sigue igual.
export function FichaPanel({ panel, lang, controls, onAdd, cart, viaje, mila }: { panel: PanelView; lang: FichaLang; controls: BookingControls; onAdd?: (ref: string, quote: boolean) => void; cart?: AddLocator; /** REQ-11723 */ viaje?: ViajeParaAgregar; /** REQ-11807: «Mila arma mi viaje»; reemplaza a «Escribir a Mila», no se suma. */ mila?: React.ReactNode }) {
    const advisor = <AdvisorLink view={panel.advisor} />;
    return (
        <PricePanel price={panel.price} cancellation={panel.cancellation} tabla={panel.tabla}>
            <BookingControl plan={panel.plan} lang={lang} controls={controls} fallback={advisor} />
            <PaymentNote view={panel.payment} />
            <TipGuideNote view={panel.tipGuide} />{/* REQ-10921 */}
            <PaidPolicyPanelNote view={panel.paidPolicy} />{/* REQ-10922 */}
            {onAdd ? <AddToTripButton view={panel.addToTrip} onAdd={onAdd} /> : cart && <AddToTripForm view={panel.addToTrip} locator={cart} viaje={viaje} />}
            {panel.plan.control !== 'advisor' && controls[panel.plan.control] && (mila ?? <AdvisorLink view={panel.advisor} compact />)}
        </PricePanel>
    );
}

/** «Agregar a mi viaje» en el cuerpo en celular (decisión 25); null mientras no haya carrito. */
// REQ-10859 REQ-11163
export function FichaMobileAdd({ panel, onAdd, cart }: { panel: PanelView; onAdd?: (ref: string, quote: boolean) => void; cart?: AddLocator }): React.ReactElement | null {
    if (!panel.addToTrip) return null;
    if (onAdd) return <AddToTripButton view={panel.addToTrip} onAdd={onAdd} />;
    return cart ? <AddToTripForm view={panel.addToTrip} locator={cart} /> : null;
}
