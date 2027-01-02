/** REQ-10928: en computadora, el formulario del viaje queda debajo del calendario; este botón lo acerca desde la primera pantalla. */
// REQ-10928
export function IrASolicitud({ cta }: { cta: string }) {
    return (
        <a href="#solicitar" className="hidden lg:block rounded-xl bg-[#C12909] px-5 py-3 text-center text-sm font-semibold text-white transition-colors hover:bg-[#A32207]">{cta}</a>
    );
}
