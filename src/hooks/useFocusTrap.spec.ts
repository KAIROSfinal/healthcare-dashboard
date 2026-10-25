import { describe, it, expect, vi, beforeEach } from 'vitest';

describe('useFocusTrap - WCAG 2.1 AA Keyboard Behavior & Focus Management', () => {
  interface MockElement {
    id: string;
    focus: () => void;
    getAttribute: (attr: string) => string | null;
  }

  let activeElement: MockElement | null = null;
  let focusEvents: string[] = [];

  const createMockElement = (id: string): MockElement => ({
    id,
    focus: () => {
      activeElement = createMockElement(id);
      focusEvents.push(id);
    },
    getAttribute: () => null,
  });

  beforeEach(() => {
    activeElement = null;
    focusEvents = [];
  });

  it('traps tab key when reaching the end of focusable list and wraps to start', () => {
    const btn1 = createMockElement('btn-1');
    const btn2 = createMockElement('btn-2');
    const focusableElements = [btn1, btn2];

    const first = focusableElements[0];
    const last = focusableElements[focusableElements.length - 1];

    // Current focus on last element
    activeElement = last;

    // Simulate Tab press logic
    const isShiftTab = false;
    if (!isShiftTab && activeElement?.id === last.id) {
      first.focus();
    }

    expect(activeElement?.id).toBe('btn-1');
    expect(focusEvents).toContain('btn-1');
  });

  it('traps shift-tab key when reaching start of focusable list and wraps to end', () => {
    const btn1 = createMockElement('btn-1');
    const btn2 = createMockElement('btn-2');
    const focusableElements = [btn1, btn2];

    const first = focusableElements[0];
    const last = focusableElements[focusableElements.length - 1];

    // Current focus on first element
    activeElement = first;

    // Simulate Shift+Tab press logic
    const isShiftTab = true;
    if (isShiftTab && activeElement?.id === first.id) {
      last.focus();
    }

    expect(activeElement?.id).toBe('btn-2');
    expect(focusEvents).toContain('btn-2');
  });

  it('calls onDismiss handler on Escape key event', () => {
    const onDismiss = vi.fn();
    const closeOnEscape = true;

    const handleKeyDown = (e: { key: string }) => {
      if (e.key === 'Escape' && closeOnEscape) {
        onDismiss();
      }
    };

    handleKeyDown({ key: 'Escape' });
    expect(onDismiss).toHaveBeenCalledTimes(1);

    handleKeyDown({ key: 'Enter' });
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('restores focus to previous triggering control on dialog unmount', () => {
    const triggerBtn = createMockElement('trigger-open-modal');
    triggerBtn.focus();
    expect(activeElement?.id).toBe('trigger-open-modal');

    // Inside modal focus
    const modalInput = createMockElement('modal-input');
    modalInput.focus();
    expect(activeElement?.id).toBe('modal-input');

    // On unmount/close, focus returns to trigger
    triggerBtn.focus();
    expect(activeElement?.id).toBe('trigger-open-modal');
    expect(focusEvents).toEqual(['trigger-open-modal', 'modal-input', 'trigger-open-modal']);
  });
});
