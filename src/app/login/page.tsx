"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Authenticator,
  Radio,
  RadioGroupField,
  TextField,
  useAuthenticator,
} from "@aws-amplify/ui-react";
import { Center, Loader } from "@mantine/core";
import "@aws-amplify/ui-react/styles.css";
import type { signUp } from "aws-amplify/auth";
import {
  NAME_FIELD,
  ROLE_FIELD,
  ROLES,
  isAccountRole,
  signUpWithDetails,
} from "@/lib/auth/role";

const services = {
  // Amplify types handleSignUp with signUp's server-side overload too; we only
  // run in the browser, so the single-argument version is all that's called.
  handleSignUp: signUpWithDetails as typeof signUp,
  async validateCustomSignUp(formData: Record<string, string>) {
    if (!isAccountRole(formData[ROLE_FIELD])) {
      return { [ROLE_FIELD]: "Choose journal editor or rubric designer" };
    }
  },
};

const components = {
  SignUp: {
    FormFields() {
      return (
        <>
          <Authenticator.SignUp.FormFields />
          <TextField
            label="Name (optional)"
            name={NAME_FIELD}
            placeholder="Enter your name"
            autoComplete="name"
          />
          <RoleField />
        </>
      );
    },
  },
};

export default function LoginPage() {
  return (
    <Center mih="100vh">
      <Authenticator services={services} components={components}>
        <GoHome />
      </Authenticator>
    </Center>
  );
}

function RoleField() {
  const { validationErrors } = useAuthenticator((ctx) => [
    ctx.validationErrors,
  ]);
  const error = validationErrors[ROLE_FIELD];
  const message = Array.isArray(error) ? error.join(", ") : error;

  return (
    <RadioGroupField
      legend="I'm signing up as a"
      name={ROLE_FIELD}
      isRequired
      hasError={!!message}
      errorMessage={message}
    >
      {Object.entries(ROLES).map(([value, label]) => (
        <Radio key={value} value={value}>
          {label}
        </Radio>
      ))}
    </RadioGroupField>
  );
}

// Rendered by the Authenticator once signed in (including right after sign-up,
// since Amplify auto signs in after the email code is confirmed).
function GoHome() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/");
  }, [router]);
  return <Loader />;
}
