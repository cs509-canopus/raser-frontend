import { signUp } from "aws-amplify/auth";
import {
  NAME_FIELD,
  ROLE_FIELD,
  clearPendingSetup,
  getPendingSetup,
  isAccountRole,
  savePendingSetup,
  signUpWithDetails,
} from "../src/lib/auth/role";

jest.mock("aws-amplify/auth", () => ({ signUp: jest.fn() }));
const mockSignUp = signUp as jest.MockedFunction<typeof signUp>;

// jest runs in node: give the module a window and an in-memory localStorage
const store = new Map<string, string>();
beforeAll(() => {
  Object.assign(globalThis, {
    window: globalThis,
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    },
  });
});
beforeEach(() => {
  store.clear();
  mockSignUp.mockReset();
});

describe("isAccountRole", () => {
  test.each(["journal_designer", "rubric_designer"])("%s is a role", (r) => {
    expect(isAccountRole(r)).toBe(true);
  });

  test.each(["journal_editor", "", undefined, 1])("%p is not a role", (r) => {
    expect(isAccountRole(r)).toBe(false);
  });
});

describe("pending setup", () => {
  test("round-trips, ignoring email case and whitespace", () => {
    savePendingSetup(" Me@Example.com", { role: "rubric_designer", name: "A" });
    expect(getPendingSetup("me@example.com")).toEqual({
      role: "rubric_designer",
      name: "A",
    });
  });

  test("clear removes it", () => {
    savePendingSetup("me@example.com", { role: "journal_designer" });
    clearPendingSetup("ME@example.com");
    expect(getPendingSetup("me@example.com")).toBeNull();
  });

  test("ignores corrupt or invalid entries", () => {
    savePendingSetup("a@example.com", { role: "journal_designer" });
    const [key] = store.keys();
    store.set(key, "not json");
    expect(getPendingSetup("a@example.com")).toBeNull();
    store.set(key, JSON.stringify({ role: "journal_editor" }));
    expect(getPendingSetup("a@example.com")).toBeNull();
  });
});

describe("signUpWithDetails", () => {
  const input = (attrs: Record<string, string>) => ({
    username: "me@example.com",
    password: "pw",
    options: { userAttributes: { email: "me@example.com", ...attrs } },
  });

  test("strips role and name from Cognito and saves them", async () => {
    mockSignUp.mockResolvedValue({} as Awaited<ReturnType<typeof signUp>>);
    await signUpWithDetails(
      input({ [ROLE_FIELD]: "journal_designer", [NAME_FIELD]: "  Ada  " }),
    );

    expect(mockSignUp.mock.calls[0][0].options?.userAttributes).toEqual({
      email: "me@example.com",
    });
    expect(getPendingSetup("me@example.com")).toEqual({
      role: "journal_designer",
      name: "Ada",
    });
  });

  test("leaves out a blank name", async () => {
    mockSignUp.mockResolvedValue({} as Awaited<ReturnType<typeof signUp>>);
    await signUpWithDetails(
      input({ [ROLE_FIELD]: "rubric_designer", [NAME_FIELD]: "   " }),
    );
    expect(getPendingSetup("me@example.com")).toEqual({
      role: "rubric_designer",
    });
  });

  test("saves nothing when Cognito rejects the sign-up", async () => {
    mockSignUp.mockRejectedValue(new Error("UsernameExistsException"));
    await expect(
      signUpWithDetails(input({ [ROLE_FIELD]: "rubric_designer" })),
    ).rejects.toThrow();
    expect(getPendingSetup("me@example.com")).toBeNull();
  });
});
