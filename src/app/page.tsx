"use client";
import styles from "./page.module.css";
import RubricDesignerDashboard from "./RubricDesignerDashboard";
import JournalEditorDashboard from "./JournalEditorDashboard";
import { useState } from "react";
import { useAccount } from "./AccountProvider";
import { Button, Flex } from "@mantine/core";

export default function Home() {
  const { role } = useAccount();
  // open the dashboard for the user's role (buttons still switch)
  const [isRubricEditor, setIsRubricEditor] = useState(
    role === "rubric_designer",
  );

  return (
    <div className={styles.page}>
      <Flex direction="row" gap="xs" justify="center">
        <Button
          className={styles.button}
          onClick={() => setIsRubricEditor(false)}
        >
          Show journal editor dashboard
        </Button>
        <Button
          className={styles.button}
          onClick={() => setIsRubricEditor(true)}
        >
          Show rubric designer dashboard
        </Button>
      </Flex>
      {isRubricEditor ? (
        <RubricDesignerDashboard />
      ) : (
        <JournalEditorDashboard />
      )}
    </div>
  );
}
