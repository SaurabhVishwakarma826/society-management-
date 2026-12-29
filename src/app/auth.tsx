import { Redirect } from 'expo-router';

/** Landing address after Google sign-in, in case the phone opens it as a page. */
export default function Auth() { return <Redirect href="/" />; }
