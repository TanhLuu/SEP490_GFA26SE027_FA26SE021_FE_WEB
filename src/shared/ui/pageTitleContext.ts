import { createContext } from 'react';

/**
 * True when the layout already names the open page (its menu entry is selected and the top bar
 * shows it). `PageHeader` then keeps only its actions; the title stays for screen readers.
 */
export const PageTitleShownContext = createContext(false);
