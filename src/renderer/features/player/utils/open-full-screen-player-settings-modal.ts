import { openContextModal } from '@mantine/modals';

import { isCapacitorNative } from '/@/renderer/utils/is-capacitor';

export const openFullScreenPlayerSettingsModal = () => {
    const win = window as typeof window & { innerWidth?: number };
    const isMobile =
        isCapacitorNative() || (typeof win.innerWidth === 'number' && win.innerWidth <= 768);

    openContextModal({
        innerProps: {},
        modal: 'fullScreenPlayerSettings',
        overlayProps: {
            blur: 0,
            opacity: 0,
        },
        size: isMobile ? 'full' : 'xl',
        transitionProps: {
            transition: 'pop',
        },
        withCloseButton: isMobile,
    });
};
