import { createHashView, createRideView, type HashView, type RideView } from './hash-view';
import { SCREENS } from './screen-routes';

/*
 * Made once, here, for every screen a hash opens: each keeps its own store, and the page and
 * Account read the same one for the same screen. Record has none: it shows when none of
 * these does.
 */
const SCREEN_VIEWS = {
  history: createHashView(SCREENS.history.hash),
  profile: createHashView(SCREENS.profile.hash),
  accountSettings: createHashView(SCREENS.accountSettings.hash),
  agreement: createHashView(SCREENS.agreement.hash),
  changePassword: createHashView(SCREENS.changePassword.hash),
  deleteAccount: createHashView(SCREENS.deleteAccount.hash),
};

type HashScreenName = keyof typeof SCREEN_VIEWS;

/** Whether `screen` is showing, kept in the URL's hash, with the moves to and from it. */
export function useScreenView(screen: HashScreenName): HashView {
  return SCREEN_VIEWS[screen]();
}

/** Account settings and the screens inside it: each shows in Account's place, with no toolbar. */
export function useScreensInsideAccount(): readonly HashView[] {
  const settings = useScreenView('accountSettings');
  const agreement = useScreenView('agreement');
  const changePassword = useScreenView('changePassword');
  const deleteAccount = useScreenView('deleteAccount');
  return [settings, agreement, changePassword, deleteAccount];
}

const RIDE_VIEW = createRideView();

/** Which ride's screen is showing, kept in the URL's hash as `#ride/<id>`, with its moves. */
export function useRideView(): RideView {
  return RIDE_VIEW();
}
