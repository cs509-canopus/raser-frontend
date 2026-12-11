"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useAuthenticator } from "@aws-amplify/ui-react";
import { fetchAuthSession } from "aws-amplify/auth";
import {
  Button,
  Center,
  Group,
  Loader,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import {
  getAccountAccess,
  setupAccount,
  type Account,
} from "@/lib/account-api";
import { clearPendingSetup, getPendingSetup } from "@/lib/auth/role";

const AccountContext = createContext<Account | null>(null);

/**
 * The signed-in user's account (role, name, email) from our backend. Only
 * usable inside AccountProvider, which doesn't render its children until the
 * account has loaded.
 */
export function useAccount(): Account {
  const account = useContext(AccountContext);
  if (!account) {
    throw new Error("useAccount must be used inside AccountProvider");
  }
  return account;
}

type State =
  { status: "error"; message: string } | { status: "ready"; account: Account };

/**
 * Loads the signed-in user's account. On the first login after sign-up it
 * first sends the details entered at sign-up to POST /account/setup.
 */
export default function AccountProvider({ children }: { children: ReactNode }) {
  const { user, signOut } = useAuthenticator((ctx) => [ctx.user]);
  const userID = user?.userId;
  const loginID = user?.signInDetails?.loginId;
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  // Results are tagged with the load they came from, so a new user or a retry
  // shows the loader until its own load finishes (no stale account).
  const loadKey = `${userID}|${loginID}|${attempt}`;
  const [loaded, setLoaded] = useState<{ key: string; state: State } | null>(
    null,
  );

  useEffect(() => {
    let cancelled = false;
    loadAccount(loginID).then((state) => {
      if (!cancelled) setLoaded({ key: loadKey, state });
    });
    return () => {
      cancelled = true;
    };
  }, [loadKey, loginID]);

  const state = loaded?.key === loadKey ? loaded.state : null;

  if (!state) {
    return (
      <Center mih="100vh">
        <Loader />
      </Center>
    );
  }

  if (state.status === "error") {
    return (
      <Center mih="100vh" px="md">
        <Stack align="center" gap="sm" maw={420}>
          <Title order={3}>Couldn&apos;t load your account</Title>
          <Text c="dimmed" ta="center">
            {state.message}
          </Text>
          <Group>
            <Button variant="default" onClick={retry}>
              Try again
            </Button>
            <Button onClick={signOut}>Log out</Button>
          </Group>
        </Stack>
      </Center>
    );
  }

  return (
    <AccountContext.Provider value={state.account}>
      {children}
    </AccountContext.Provider>
  );
}

async function loadAccount(loginID: string | undefined): Promise<State> {
  const email = (await getSessionEmail()) ?? loginID;

  // first login after sign-up: record the role and name in our database
  const pending = email ? getPendingSetup(email) : null;
  if (email && pending) {
    const { error } = await setupAccount({ email, ...pending });
    if (error) {
      // keep the pending details so "Try again" or the next login retries
      return {
        status: "error",
        message: "We couldn't finish setting up your account.",
      };
    }
    clearPendingSetup(email);
  }

  const { result, error } = await getAccountAccess();
  if (error) {
    const notSetUp = "statusCode" in error && error.statusCode === 404;
    return {
      status: "error",
      message: notSetUp
        ? "Your account hasn't been set up yet. Account setup happens on the first login in the browser you signed up in."
        : "Something went wrong while loading your account.",
    };
  }
  return { status: "ready", account: result };
}

/** The email claim from the ID token, if there's a session. */
async function getSessionEmail(): Promise<string | undefined> {
  try {
    const { tokens } = await fetchAuthSession();
    const email = tokens?.idToken?.payload.email;
    return typeof email === "string" ? email : undefined;
  } catch {
    return undefined;
  }
}
