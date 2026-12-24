"use client";

import { useCallback, useState } from "react";
import dynamic from "next/dynamic";
import { Button } from "@/components/ui/Button";

// 확인창은 물어볼 때 받는다.
const AlertDialog = dynamic(() =>
  import("@astryxdesign/core/AlertDialog").then((module) => module.AlertDialog)
);
const Dialog = dynamic(() => import("@astryxdesign/core/Dialog").then((module) => module.Dialog));

type DialogState = {
  message: string;
  okOnly: boolean;
  resolve: (value: boolean) => void;
};

// 네이티브 confirm()/alert() 대신 쓰는 인앱 다이얼로그(Promise 기반).
// 확인은 Astryx AlertDialog(WAI-ARIA alertdialog: 포커스 가두기·복귀, Esc 취소, 바깥 클릭으로 닫히지 않음),
// 안내만 하는 alert 는 Astryx Dialog 로 그린다.
export function useConfirmDialog() {
  const [state, setState] = useState<DialogState | null>(null);

  const confirm = useCallback((message: string) => {
    return new Promise<boolean>((resolve) => {
      setState({ message, okOnly: false, resolve });
    });
  }, []);

  const alert = useCallback((message: string) => {
    return new Promise<void>((resolve) => {
      setState({ message, okOnly: true, resolve: () => resolve() });
    });
  }, []);

  const close = (result: boolean) => {
    state?.resolve(result);
    setState(null);
  };

  const dialog = !state ? null : state.okOnly ? (
    <Dialog
      isOpen
      onOpenChange={(open) => {
        if (!open) close(true);
      }}
      width={360}
      purpose="info"
      className="dadaeyu-dialog"
    >
      <div role="alert" className="space-y-5">
        <p className="text-ink text-body whitespace-pre-wrap">{state.message}</p>
        <Button variant="accent" size="xl" className="w-full" onClick={() => close(true)}>
          확인
        </Button>
      </div>
    </Dialog>
  ) : (
    <AlertDialog
      isOpen
      onOpenChange={(open) => {
        if (!open) close(false);
      }}
      title={state.message}
      description=""
      cancelLabel="취소"
      actionLabel="확인"
      actionVariant="primary"
      onAction={() => close(true)}
      width={360}
      className="dadaeyu-dialog"
    />
  );

  return { confirm, alert, dialog };
}
