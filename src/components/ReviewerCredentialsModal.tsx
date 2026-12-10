import {
  Alert,
  Button,
  CopyButton,
  Group,
  Modal,
  Stack,
  TextInput,
} from "@mantine/core";

interface ReviewerCredentialsModalProps {
  /** Whether the modal should be shown */
  opened: boolean;

  /** Called when the user is done viewing the credentials */
  closeModal: () => void;

  /** ID of the newly created review */
  reviewID: string;

  /** PIN the reviewer needs to access the review */
  pin: string;
}

/**
 * Modal shown after assigning a reviewer. Displays the review URL and PIN for the
 * editor to copy and send to the reviewer. The PIN can't be retrieved again later,
 * so the modal can only be closed with the "Done" button (not by clicking outside
 * or pressing escape) to avoid dismissing it by accident.
 */
export function ReviewerCredentialsModal({
  opened,
  closeModal,
  reviewID,
  pin,
}: ReviewerCredentialsModalProps) {
  // Use the origin of the running frontend (localhost or CloudFront)
  const reviewURL =
    typeof window === "undefined"
      ? ""
      : `${window.location.origin}/reviews/?id=${reviewID}`;

  return (
    <Modal
      opened={opened}
      onClose={closeModal}
      title="Reviewer assigned"
      size="lg"
      withCloseButton={false}
      closeOnClickOutside={false}
      closeOnEscape={false}
    >
      <Stack>
        <Alert color="yellow" variant="light" title="Copy these down now">
          This is the only time the PIN will be shown. Send the review link and
          PIN to the reviewer. You will not be able to view the PIN again after
          closing this window.
        </Alert>

        <CopyableField label="Review link" value={reviewURL} />
        <CopyableField label="PIN" value={pin} />

        <Group justify="flex-end">
          <Button variant="filled" color="dark" onClick={closeModal}>
            Done
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}

function CopyableField({ label, value }: { label: string; value: string }) {
  return (
    <Group align="flex-end" wrap="nowrap">
      <TextInput
        label={label}
        value={value}
        readOnly
        onFocus={(event) => event.currentTarget.select()}
        style={{ flex: 1, minWidth: 0 }}
      />
      <CopyButton value={value}>
        {({ copied, copy }) => (
          <Button
            variant={copied ? "light" : "default"}
            color={copied ? "green" : undefined}
            onClick={copy}
            miw={90}
          >
            {copied ? "Copied" : "Copy"}
          </Button>
        )}
      </CopyButton>
    </Group>
  );
}
