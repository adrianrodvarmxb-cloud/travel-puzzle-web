/** REQ-11262: tarjeta de socio como los referentes: foto circular arriba, nombre y cargo centrados; todas a la misma altura. */
export function TeamMemberCard({ name, role, photo, trayectoria, linkedin }: { name: string; role: string; photo: string | null; trayectoria: string; linkedin?: string }) {
  return (
    <div className="flex h-full flex-col items-center rounded-2xl border border-[#008DFF]/45 bg-[#0E1A40] px-6 py-8 text-center">
      {photo ? (
        <img src={photo} alt={name} width={600} height={600} loading="lazy" className="h-40 w-40 rounded-full object-cover ring-2 ring-[#008DFF]/60 md:h-44 md:w-44" />
      ) : null}
      <h3 className="font-display mt-5 flex items-center justify-center text-lg font-bold leading-snug text-white sm:min-h-[3.5rem]">{name}</h3>
      <p className="mt-1 text-[15px] font-medium text-[#EAF54F]">{role}</p>
      <p className="mt-3 text-[15px] leading-relaxed text-[#C9D6F5]">{trayectoria}</p>
      {/* REQ-11841 */}
      {linkedin && <a href={linkedin} target="_blank" rel="noopener noreferrer" aria-label={`LinkedIn: ${name}`} className="mt-2 inline-flex min-h-12 items-center px-3 text-[15px] font-semibold text-[#7CC4FF] underline underline-offset-4 hover:text-white">LinkedIn</a>}
    </div>
  );
}
