import React, { type ComponentProps, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActionMenuButton,
  DocumentIcon,
  launchWorkspace,
  useWorkspaces,
  getCurrentUser,
} from '@openmrs/esm-framework';
import {
  clinicalFormsWorkspace,
  formEntryWorkspace,
  htmlFormEntryWorkspace,
  useLaunchWorkspaceRequiringVisit,
} from '@openmrs/esm-patient-common-lib';

const INITIAL_FORM_UUID = '30413aeb-e448-46c3-b2c1-52e19233906f'; // Sahavagi
const FOLLOW_UP_FORM_UUID = 'f4478b82-ac44-4e86-af1b-b5b00af23c28'; // Follow-up
const COUNSELOR_FORM_UUID = 'effc3190-3189-4fc2-9a19-ffee5d5ece95'; // Counselor

function getPatientUuidFromUrl(): string | null {
  const match = window.location.pathname.match(/\/patient\/([^/]+)/);
  return match ? match[1] : null;
}

const ClinicalFormActionButton: React.FC = () => {
  const { t } = useTranslation();
  const { workspaces } = useWorkspaces();
  const launchFormsWorkspace = useLaunchWorkspaceRequiringVisit(clinicalFormsWorkspace);
  const hasLaunchedRef = useRef(false);

  const formEntryWorkspaces = workspaces.filter((w) => w.name === formEntryWorkspace);
  const htmlFormEntryWorkspaces = workspaces.filter((w) => w.name === htmlFormEntryWorkspace);

  const launchPatientWorkspaceCb = () => {
    if (formEntryWorkspaces.length > 0) {
      launchWorkspace(formEntryWorkspace, {
        workspaceTitle: formEntryWorkspaces[0]?.additionalProps?.['workspaceTitle'],
      });
      return;
    }

    if (htmlFormEntryWorkspaces.length > 0) {
      launchWorkspace(htmlFormEntryWorkspace, {
        workspaceTitle: htmlFormEntryWorkspaces[0]?.additionalProps?.['workspaceTitle'],
      });
      return;
    }

    launchFormsWorkspace();
  };

  // -------- AUTO LAUNCH --------
  useEffect(() => {
    const patientUuid = getPatientUuidFromUrl();
    if (!patientUuid || hasLaunchedRef.current) return;

    const sub = getCurrentUser().subscribe(async (session) => {
      const user = session?.user;
      if (!user) return;

      hasLaunchedRef.current = true;

      const isSelfRegistrationUser = user.roles?.some(
        (r) => r.display === 'self registration'
      );

      try {
        let formToOpen: string;
        let workspaceTitle: string;

        // ---------- NON SELF-REGISTRATION ----------
        if (!isSelfRegistrationUser) {
          formToOpen = COUNSELOR_FORM_UUID;
          workspaceTitle = 'काउन्सिलर फारम';
        }

        // ---------- SELF REGISTRATION ----------
        else {
          const res = await fetch(
            `/openmrs/ws/rest/v1/encounter?patient=${patientUuid}&form=${INITIAL_FORM_UUID}&v=custom:(uuid)`
          );
          const data = await res.json();

          const isSahavagiFilled = data.results?.length > 0;

          formToOpen = isSahavagiFilled
            ? FOLLOW_UP_FORM_UUID
            : INITIAL_FORM_UUID;

          workspaceTitle = isSahavagiFilled
            ? '(पुनः भेट) फारम'
            : 'सहभागी फारम';
        }

        setTimeout(() => {
          launchWorkspace(formEntryWorkspace, {
            workspaceTitle,
            formInfo: {
              patientUuid,
              formUuid: formToOpen,
              encounterUuid: undefined,
              visitUuid: undefined,
              visitTypeUuid: undefined,
              visitStartDatetime: undefined,
              visitStopDatetime: undefined,
              htmlForm: null,
            },
          });
        }, 300);
      } catch (err) {
        console.error('Error checking previous encounters:', err);
        launchFormsWorkspace();
      }
    });

    return () => sub.unsubscribe();
  }, []);

  return (
    <ActionMenuButton
      getIcon={(props: ComponentProps<typeof DocumentIcon>) => <DocumentIcon {...props} />}
      label={t('clinicalForms', 'Clinical forms')}
      iconDescription={t('clinicalForms', 'Clinical forms')}
      handler={launchPatientWorkspaceCb}
      type="clinical-form"
    />
  );
};

export default ClinicalFormActionButton;
