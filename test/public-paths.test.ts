import { isLoginPath, isPublicPath } from "../src/lib/auth/public-paths";

describe("isPublicPath", () => {
  test.each(["/reviews", "/reviews/", "/reviews/edit/"])(
    "%s is public",
    (p) => {
      expect(isPublicPath(p)).toBe(true);
    },
  );

  test.each(["/", "/papers/", "/rubrics/", "/reviewsfoo/", "/login/"])(
    "%s is not public",
    (p) => {
      expect(isPublicPath(p)).toBe(false);
    },
  );

  test("null pathname is not public", () => {
    expect(isPublicPath(null)).toBe(false);
  });
});

describe("isLoginPath", () => {
  test("matches /login and /login/", () => {
    expect(isLoginPath("/login")).toBe(true);
    expect(isLoginPath("/login/")).toBe(true);
  });

  test("does not match other pages", () => {
    expect(isLoginPath("/reviews/")).toBe(false);
    expect(isLoginPath(null)).toBe(false);
  });
});
