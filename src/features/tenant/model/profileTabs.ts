import { useEffect, useRef } from 'react';

export const PROFILE_TABS = [
  { id: 'info', label: 'Thông tin hiệp hội' },
  { id: 'branding', label: 'Nhận diện thương hiệu' },
  { id: 'landing', label: 'Trang giới thiệu' },
] as const;

export type ProfileTab = (typeof PROFILE_TABS)[number]['id'];

/** Saves one tab. False when a value is invalid or the save was refused; the tab itself says why. */
export type SaveTab = () => Promise<boolean>;

/** A tab hands over its save while it holds unsaved edits, and null when it holds none. */
export type RegisterUnsaved = (tab: ProfileTab, save: SaveTab | null) => void;

/** Lets the page's one "Lưu thay đổi" button know that this tab has unsaved edits and save them. */
export function useUnsavedTab(
  tab: ProfileTab,
  register: RegisterUnsaved,
  unsaved: boolean,
  save: SaveTab,
) {
  const latest = useRef(save);
  useEffect(() => {
    latest.current = save;
  });
  useEffect(() => {
    register(tab, unsaved ? () => latest.current() : null);
    return () => register(tab, null);
  }, [tab, register, unsaved]);
}
