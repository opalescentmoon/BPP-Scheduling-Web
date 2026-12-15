import {
  formatJakartaTime,
  getJakartaDayOfWeek,
  isAfterToday,
  isOperationalDay,
  isValidDate,
  isWithinOperationalHours,
  rangesOverlap,
  toJakartaInstant,
  todayInJakarta,
} from './schedule-rules.js';

describe('schedule rules', () => {
  describe('todayInJakarta / isAfterToday (WIB, not UTC)', () => {
    it('uses the Jakarta date when UTC is still on the previous day', () => {
      // 2027-01-09 23:30 UTC is already 2027-01-10 06:30 WIB.
      const now = new Date('2027-01-09T23:30:00Z');
      expect(todayInJakarta(now)).toBe('2027-01-10');
      expect(isAfterToday('2027-01-10', now)).toBe(false); // hari-H
      expect(isAfterToday('2027-01-11', now)).toBe(true);
    });

    it('rolls over to the next day exactly at 00:00 WIB (17:00 UTC)', () => {
      expect(todayInJakarta(new Date('2027-01-09T16:59:59Z'))).toBe('2027-01-09');
      expect(todayInJakarta(new Date('2027-01-09T17:00:00Z'))).toBe('2027-01-10');
    });

    it('treats past dates as not bookable', () => {
      const now = new Date('2027-01-10T03:00:00Z');
      expect(isAfterToday('2027-01-09', now)).toBe(false);
      expect(isAfterToday('2026-12-31', now)).toBe(false);
    });
  });

  describe('isValidDate', () => {
    it('accepts real dates and rejects impossible ones', () => {
      expect(isValidDate('2027-02-28')).toBe(true);
      expect(isValidDate('2028-02-29')).toBe(true);
      expect(isValidDate('2027-02-29')).toBe(false);
      expect(isValidDate('2027-13-01')).toBe(false);
      expect(isValidDate('27-01-01')).toBe(false);
    });
  });

  describe('toJakartaInstant / formatJakartaTime', () => {
    it('stores HH:mm WIB as the matching UTC instant and reads it back', () => {
      const instant = toJakartaInstant('2027-01-10', '09:30');
      expect(instant.toISOString()).toBe('2027-01-10T02:30:00.000Z');
      expect(formatJakartaTime(instant)).toBe('09:30');
    });

    it('keeps early-morning WIB times on the right day', () => {
      const instant = toJakartaInstant('2027-01-10', '05:00');
      expect(instant.toISOString()).toBe('2027-01-09T22:00:00.000Z');
      expect(formatJakartaTime(instant)).toBe('05:00');
    });
  });

  describe('rangesOverlap', () => {
    const at = (time: string) => toJakartaInstant('2027-01-10', time);

    it.each([
      ['09:00', '10:00', '09:30', '10:30', true],
      ['09:00', '10:00', '08:30', '09:01', true],
      ['09:00', '12:00', '10:00', '11:00', true], // contained
      ['10:00', '11:00', '09:00', '12:00', true], // containing
      ['09:00', '10:00', '09:00', '10:00', true], // identical
      ['09:00', '10:00', '10:00', '11:00', false], // back-to-back
      ['10:00', '11:00', '09:00', '10:00', false],
      ['09:00', '10:00', '13:00', '14:00', false],
    ])('%s-%s vs %s-%s -> %s', (a1, a2, b1, b2, expected) => {
      expect(rangesOverlap(at(a1), at(a2), at(b1), at(b2))).toBe(expected);
    });
  });

  describe('operational day and hours (Senin–Sabtu, 09:00–16:00 WIB)', () => {
    it('identifies day of week in WIB and rejects Sunday only', () => {
      // 2027-01-10 is Sunday, 2027-01-11..2027-01-16 are Monday..Saturday, 2027-01-17 is Sunday
      expect(getJakartaDayOfWeek('2027-01-10')).toBe(0);
      expect(isOperationalDay('2027-01-10')).toBe(false);
      expect(getJakartaDayOfWeek('2027-01-17')).toBe(0);
      expect(isOperationalDay('2027-01-17')).toBe(false);

      expect(getJakartaDayOfWeek('2027-01-11')).toBe(1); // Senin
      expect(isOperationalDay('2027-01-11')).toBe(true);
      expect(getJakartaDayOfWeek('2027-01-16')).toBe(6); // Sabtu
      expect(isOperationalDay('2027-01-16')).toBe(true);
    });

    it.each([
      ['08:30', '09:30', false],
      ['08:59', '10:00', false],
      ['15:30', '16:30', false],
      ['15:00', '16:01', false],
      ['10:00', '10:00', false],
      ['11:00', '10:00', false],
      ['09:00', '10:00', true],
      ['15:00', '16:00', true],
      ['09:00', '16:00', true],
    ])('hours %s-%s WIB -> %s', (start, end, expected) => {
      const tanggal = '2027-01-11';
      expect(
        isWithinOperationalHours(
          tanggal,
          toJakartaInstant(tanggal, start),
          toJakartaInstant(tanggal, end),
        ),
      ).toBe(expected);
    });
  });
});
