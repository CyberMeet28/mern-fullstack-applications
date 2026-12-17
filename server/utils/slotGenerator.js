const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const isValidTimeZone = (tz) => {
    try {
        Intl.DateTimeFormat("en-US", { timeZone: tz }).format(new Date());
        return true;
    } catch {
        return false;
    }
};

const parseTimeToMinutes = (timeStr) => {
    const match = TIME_REGEX.exec(String(timeStr || "").trim());
    if (!match) return null;
    return parseInt(match[1], 10) * 60 + parseInt(match[2], 10);
};

// Convert a wall-clock date ("YYYY-MM-DD") + time ("HH:mm") in a specific IANA timezone to a UTC Date
const zonedTimeToUtc = (dateStr, timeStr, timeZone) => {
    const [year, month, day] = dateStr.split("-").map(Number);
    const [hour, minute] = timeStr.split(":").map(Number);

    const utcGuess = new Date(Date.UTC(year, month - 1, day, hour, minute, 0, 0));

    const parts = new Intl.DateTimeFormat("en-US", {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false
    }).formatToParts(utcGuess);

    const map = {};
    for (const p of parts) {
        if (p.type !== "literal") map[p.type] = Number(p.value);
    }

    const tzHour = map.hour === 24 ? 0 : map.hour;
    const asUtc = Date.UTC(map.year, map.month - 1, map.day, tzHour, map.minute, map.second, 0);
    const offsetMs = asUtc - utcGuess.getTime();

    return new Date(utcGuess.getTime() - offsetMs);
};

// Get dayOfWeek (0 = Sun .. 6 = Sat) for a "YYYY-MM-DD" date
const getDayOfWeek = (dateStr) => {
    const [year, month, day] = dateStr.split("-").map(Number);
    return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
};

const formatMinutesToTime = (totalMinutes) => {
    const h = String(Math.floor(totalMinutes / 60)).padStart(2, "0");
    const m = String(totalMinutes % 60).padStart(2, "0");
    return `${h}:${m}`;
};

const validateWorkingHours = (workingHours, slotMinutes) => {
    if (!Array.isArray(workingHours) || workingHours.length !== 7) {
        return "Working hours must include all 7 days of the week";
    }

    const dur = Number(slotMinutes);
    if (!Number.isInteger(dur) || dur < 5 || dur > 240) {
        return "Slot duration must be between 5 and 240 minutes";
    }

    for (const day of workingHours) {
        if (!day.isWorking) continue;

        const openMin = parseTimeToMinutes(day.openTime);
        const closeMin = parseTimeToMinutes(day.closeTime);
        if (openMin === null || closeMin === null) {
            return "Invalid opening or closing time format (use HH:mm)";
        }
        if (openMin >= closeMin) {
            return "Opening time must be earlier than closing time";
        }
        if (closeMin - openMin < dur) {
            return "Working hours must accommodate at least one appointment slot";
        }

        const breaks = Array.isArray(day.breaks) ? day.breaks : [];
        const parsedBreaks = [];
        for (const b of breaks) {
            const bStart = parseTimeToMinutes(b.startTime);
            const bEnd = parseTimeToMinutes(b.endTime);
            if (bStart === null || bEnd === null || bStart >= bEnd) {
                return "Break start time must be earlier than break end time";
            }
            if (bStart < openMin || bEnd > closeMin) {
                return "Break periods must fall within working hours";
            }
            parsedBreaks.push({ start: bStart, end: bEnd });
        }

        parsedBreaks.sort((a, b) => a.start - b.start);
        for (let i = 1; i < parsedBreaks.length; i++) {
            if (parsedBreaks[i].start < parsedBreaks[i - 1].end) {
                return "Break periods must not overlap";
            }
        }
    }

    return null;
};

const generateSlotsForDate = ({ provider, dateStr, bookedStarts = [], now = new Date() }) => {
    if (!DATE_REGEX.test(String(dateStr || ""))) {
        return { error: "Invalid date format. Use YYYY-MM-DD." };
    }

    const dayOfWeek = getDayOfWeek(dateStr);
    const daySchedule = provider.workingHours.find(d => d.dayOfWeek === dayOfWeek);

    if (!daySchedule || !daySchedule.isWorking) {
        return { slots: [] };
    }

    const openMin = parseTimeToMinutes(daySchedule.openTime);
    const closeMin = parseTimeToMinutes(daySchedule.closeTime);
    const slotMinutes = provider.slotMinutes;
    const breaks = (daySchedule.breaks || []).map(b => ({
        start: parseTimeToMinutes(b.startTime),
        end: parseTimeToMinutes(b.endTime)
    }));

    const bookedSet = new Set(bookedStarts.map(d => new Date(d).getTime()));
    const slots = [];

    for (let cursor = openMin; cursor + slotMinutes <= closeMin; cursor += slotMinutes) {
        const slotEndMin = cursor + slotMinutes;

        const overlapsBreak = breaks.some(b => cursor < b.end && slotEndMin > b.start);
        if (overlapsBreak) continue;

        const startTimeStr = formatMinutesToTime(cursor);
        const endTimeStr = formatMinutesToTime(slotEndMin);

        const startUtc = zonedTimeToUtc(dateStr, startTimeStr, provider.timezone);
        const endUtc = zonedTimeToUtc(dateStr, endTimeStr, provider.timezone);

        const isPast = startUtc.getTime() <= now.getTime();
        const isBooked = bookedSet.has(startUtc.getTime());

        slots.push({
            start: startUtc.toISOString(),
            end: endUtc.toISOString(),
            label: `${startTimeStr} - ${endTimeStr}`,
            available: !isPast && !isBooked,
            isPast,
            isBooked
        });
    }

    return { slots };
};

module.exports = {
    DATE_REGEX,
    isValidTimeZone,
    validateWorkingHours,
    generateSlotsForDate
};
