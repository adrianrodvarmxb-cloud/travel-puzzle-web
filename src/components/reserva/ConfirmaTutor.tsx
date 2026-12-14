/**
 * REQ-11410 (cita REQ-10646) · Casilla obligatoria del padre, madre o tutor cuando la reserva lleva un menor. El texto
 * llega ya resuelto en el idioma de la página (`guardianText`); el servidor vuelve a exigirla y la guarda con la reserva.
 */
export function ConfirmaTutor({ text, name = 'tutor', className = 'text-sm text-white/90' }: { text: string; name?: string; className?: string }) {
  return (
    <label data-confirma-tutor="" className={`flex items-start gap-3 rounded-xl border border-white/20 bg-white/5 p-3 ${className}`}>
      <input type="checkbox" name={name} value="on" required className="mt-1 h-4 w-4 shrink-0 accent-sky-400" />
      <span>{text}</span>
    </label>
  );
}
