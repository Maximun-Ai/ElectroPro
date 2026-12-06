export function createBackPolicy({
  routeBack,
  closeDialog,
  exitApp,
  toast,
  now = () => Date.now(),
  doublePressMs = 1800,
}) {
  let lastRootPress = null;
  return async function handleBack() {
    if (closeDialog?.()) {
      lastRootPress = null;
      return 'dialog';
    }
    if (routeBack?.()) {
      lastRootPress = null;
      return 'route';
    }
    const currentTime = now();
    if (lastRootPress !== null && currentTime >= lastRootPress && currentTime - lastRootPress < doublePressMs) {
      lastRootPress = null;
      await exitApp?.();
      return 'exit';
    }
    lastRootPress = currentTime;
    toast?.('Estás en el inicio. Pulsa Atrás otra vez para salir.');
    return 'root-confirmation';
  };
}
