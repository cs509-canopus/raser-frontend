// import { backend } from "../src/axios-client";

test("NEXT_PUBLIC_API_URL environment variable", () => {
  const apiEndpoint = process.env.NEXT_PUBLIC_API_URL;
  if (apiEndpoint !== undefined) {
    console.log("NEXT_PUBLIC_API_URL is set!");
  } else {
    console.log("NEXT_PUBLIC_API_URL is NOT set!");
  }
});
