/** The search bar the app draws on Android. */
type SearchField = {
  /** Search was tapped on this tab, which is where closing it goes back to. */
  opened: (from: string) => void;
  openKeyboard: () => void;
};

let from = '(home)';
let field: SearchField | undefined;
let isShown = false;
let wantsKeyboard = false;

/** The field can only take the keyboard once Android has put its tab on the screen. */
function openKeyboardWhenReady() {
  if (!wantsKeyboard || !isShown || !field) return;
  wantsKeyboard = false;
  field.openKeyboard();
}

/** Called when Search is tapped in the tab bar the app draws on Android. */
export function openSearch(tab: string) {
  from = tab;
  wantsKeyboard = true;
  field?.opened(tab);
  openKeyboardWhenReady();
}

export function searchShown(shown: boolean) {
  isShown = shown;
  openKeyboardWhenReady();
}

export const searchOpenedFrom = () => from;

export function connectSearchField(next: SearchField) {
  field = next;
  openKeyboardWhenReady();
  return () => {
    if (field === next) field = undefined;
  };
}
