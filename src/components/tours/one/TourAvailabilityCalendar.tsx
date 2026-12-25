'use client';

import { upcomingEvents } from '@/tours/lib/upcoming';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { eligeSlot, slotCopy, slotHref } from '@/tours/lib/calendar-slot';
import { useLanguage } from '@/lib/language-context';
import { ChevronLeftIcon, ChevronRightIcon, ClockIcon } from '@/assets/svg';
import { TourAvailabilityCalendarProps } from '@/types/ICalendarTypes';
import { CalendarAvailabilityService } from '@/lib/services/calendar';
import { SupportedLanguage } from '@/types';
import {
    useCalendarMonth,
    useSelectedDate,
    useEventsGrouping,
    useEventsByLanguage,
    useStoreSelectedDatesLS,
} from './hooks';

export function TourAvailabilityCalendar({ events, tourId }: TourAvailabilityCalendarProps) {
    const router = useRouter();
    const { language } = useLanguage();

    // Group events and get available dates
    // REQ-016: sin horarios pasados (Freetour también los devuelve).
    // REQ-11007 (INC-001): la hora se toma después de montar, nunca al pintar (servidor y navegador pintan igual).
    const [now, setNow] = useState<number | null>(null);
    useEffect(() => setNow(Date.now()), [events]);
    const upcoming = useMemo(() => (now === null ? [] : upcomingEvents(events, now)), [events, now]);
    const { eventsByDate, availableDates } = useEventsGrouping(upcoming);

    // Handle date selection with localStorage
    const { selectedDate, setSelectedDate, selectedDateForLS } = useSelectedDate({
        tourId,
        availableDates,
    });

    // Store selected date in localStorage
    useStoreSelectedDatesLS(selectedDateForLS);

    // Handle calendar month navigation and date calculations
    const {
        currentMonth,
        navigateMonth,
        setMonthFromDate,
        monthDates,
        currentMonthName,
        currentYear,
        daysOfWeek,
    } = useCalendarMonth({ availableDates });

    // Sync currentMonth when selectedDate is loaded from localStorage
    const hasSyncedMonth = useRef(false);
    useEffect(() => {
        // Reset when tourId changes
        hasSyncedMonth.current = false;
    }, [tourId]);

    useEffect(() => {
        if (selectedDate && !hasSyncedMonth.current) {
            // Check if selectedDate is in a different month than currentMonth
            const selectedDateObj = new Date(selectedDate + 'T00:00:00');
            const selectedMonth = selectedDateObj.getMonth();
            const selectedYear = selectedDateObj.getFullYear();
            const currentMonthValue = currentMonth.getMonth();
            const currentYearValue = currentMonth.getFullYear();

            if (selectedMonth !== currentMonthValue || selectedYear !== currentYearValue) {
                setMonthFromDate(selectedDate);
            }
            hasSyncedMonth.current = true;
        }
    }, [selectedDate, currentMonth, setMonthFromDate]);

    // Get events grouped by language for selected date
    const { selectedDateEvents, eventsByLanguage } = useEventsByLanguage({
        selectedDate,
        eventsByDate,
    });

    // REQ-11788: el horario se elige y «Lo quiero» continúa (antes la hora saltaba sola y no había botón).
    const [slotId, setSlotId] = useState<number | null>(null);
    const [falta, setFalta] = useState(false);
    const slot = eligeSlot(selectedDateEvents, slotId);
    const copy = slotCopy(language);
    const reservar = () => {
        if (!slot || !selectedDate) return setFalta(true);
        router.push(slotHref(slot, { date: selectedDate, time: formatTime(slot.date), tourId }));
    };

    // Format time helper
    const formatTime = (dateStr: string): string => {
        return CalendarAvailabilityService.formatTime(dateStr);
    };

    // Format date display helper
    const formatDateDisplay = (dateStr: string): string => {
        return CalendarAvailabilityService.formatDateDisplay(dateStr, language as SupportedLanguage);
    };

    return (
        <div className="space-y-4">
            {/* REQ-10933: flechas y días con ≥ 44 px de toque sin mover el diseño. */}
            {/* Month Navigation */}
            <div className="flex items-center justify-between">
                <button
                    onClick={() => navigateMonth('prev')}
                    className="-m-1 p-3 hover:bg-muted rounded-full transition-colors"
                    aria-label="Previous month"
                >
                    <ChevronLeftIcon className="w-5 h-5" />
                </button>

                <div className="flex items-center gap-2 px-4 py-2 bg-muted rounded-full">
                    {/* REQ-12270: solo la primera letra; la clase anterior escribía «Abril De 2027». */}
                    <span className="font-medium text-sm inline-block first-letter:uppercase">
                        {currentMonthName} {currentYear}
                    </span>
                </div>

                <button
                    onClick={() => navigateMonth('next')}
                    className="-m-1 p-3 hover:bg-muted rounded-full transition-colors"
                    aria-label="Next month"
                >
                    <ChevronRightIcon className="w-5 h-5" />
                </button>
            </div>

            {/* Days of Week Header */}
            <div className="grid grid-cols-7 gap-1 mb-2">
                {daysOfWeek.map((day, index) => (
                    <div
                        key={index}
                        className="text-center text-xs font-medium text-muted-foreground py-2"
                    >
                        {day}
                    </div>
                ))}
            </div>

            {/* Calendar Grid */}
            <div className="grid grid-cols-7 gap-1 mb-4">
                {monthDates.map((dateInfo, index) => {
                    if (dateInfo.date === 0) {
                        return <div key={index} className="aspect-square" />;
                    }

                    const isSelected = selectedDate === dateInfo.fullDate;
                    const hasEvents = dateInfo.hasEvents;

                    const handleDateClick = () => {
                        if (hasEvents) {
                            setSelectedDate(dateInfo.fullDate);
                            setFalta(false);
                        }
                    };

                    return (
                        <button
                            key={index}
                            onClick={handleDateClick}
                            disabled={!hasEvents}
                            className={`
                                relative before:absolute before:inset-y-0 before:-inset-x-0.5 before:content-['']
                                aspect-square rounded-full text-sm font-medium transition-all
                                ${isSelected
                                    ? 'bg-tp-blue-primary text-white'
                                    : hasEvents
                                        ? 'bg-muted text-foreground hover:bg-tp-blue-primary/10 border-b-2 border-tp-blue-primary cursor-pointer'
                                        : 'text-muted-foreground/30 cursor-not-allowed'
                                }
                            `}
                        >
                            {dateInfo.date}
                        </button>
                    );
                })}
            </div>

            {/* Divider */}
            <div className="border-t my-4" />

            {/* Selected Date Display */}
            {selectedDate && (
                <>
                    <div className="text-sm font-medium mb-4">
                        {formatDateDisplay(selectedDate)}
                    </div>

                    {/* Languages and Times */}
                    <div className="space-y-4">
                        {Object.entries(eventsByLanguage).map(([lang, langEvents]) => (
                            <div key={lang} className="space-y-2">
                                <div className="flex items-center gap-2">
                                    <span className="text-lg">
                                        {CalendarAvailabilityService.LANGUAGE_FLAGS[lang] || '🌐'}
                                    </span>
                                    <span className="text-sm font-medium">
                                        {CalendarAvailabilityService.LANGUAGE_NAMES[lang] || lang}
                                    </span>
                                </div>
                                <div className="flex items-center gap-2 flex-wrap">
                                    <ClockIcon className="w-4 h-4 text-muted-foreground" />
                                    {langEvents.map((event) => (
                                        <button
                                            key={event.id}
                                            type="button"
                                            aria-pressed={slot?.id === event.id}
                                            aria-label={`${CalendarAvailabilityService.LANGUAGE_NAMES[lang] || lang}, ${formatTime(event.date)}`}
                                            onClick={() => { setSlotId(event.id); setFalta(false); }}
                                            className={`min-h-11 rounded-full px-4 text-sm font-medium transition-colors cursor-pointer ${slot?.id === event.id ? 'bg-tp-blue-primary text-white ring-2 ring-white' : 'bg-muted hover:bg-tp-blue-primary/10'}`}
                                        >
                                            {formatTime(event.date)}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                    <p role="alert" className="text-sm font-medium text-amber-300 empty:hidden">{falta ? copy.falta : ''}</p>
                    <button type="button" data-reservar-horario onClick={reservar} className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-[#C12909] px-5 py-3 font-semibold text-white transition-colors hover:bg-[#A32207]">
                        {copy.cta}
                    </button>
                    <p className="text-center text-sm text-muted-foreground">{copy.sigue}</p>
                </>
            )}
        </div>
    );
}
