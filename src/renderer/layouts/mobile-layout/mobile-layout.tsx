import { useModals } from '@mantine/modals';
import clsx from 'clsx';
import { AnimatePresence } from 'motion/react';
import { Suspense, useEffect } from 'react';
import { Outlet, useNavigate } from 'react-router';

import styles from './mobile-layout.module.css';

import { ContextMenuController } from '/@/renderer/features/context-menu/context-menu-controller';
import { FullScreenVisualizer } from '/@/renderer/features/player/components/full-screen-visualizer';
import { MobileFullscreenPlayer } from '/@/renderer/features/player/components/mobile-fullscreen-player';
import { MobileSidebar } from '/@/renderer/features/sidebar/components/mobile-sidebar';
import { PlayerBar } from '/@/renderer/layouts/default-layout/player-bar';
import { MobileNavbar } from '/@/renderer/layouts/mobile-layout/mobile-navbar';
import { WindowBar } from '/@/renderer/layouts/window-bar';
import {
    useFullScreenPlayerOverlayState,
    useFullScreenPlayerStore,
    useSetFullScreenPlayerStore,
    useWindowBarStyle,
} from '/@/renderer/store';
import { isCapacitorNative } from '/@/renderer/utils/is-capacitor';
import { Drawer } from '/@/shared/components/drawer/drawer';
import { Spinner } from '/@/shared/components/spinner/spinner';
import { useDisclosure } from '/@/shared/hooks/use-disclosure';
import { Platform } from '/@/shared/types/types';

interface MobileLayoutProps {
    shell?: boolean;
}

export const MobileLayout = ({ shell }: MobileLayoutProps) => {
    const [sidebarOpened, { close: closeSidebar, open: openSidebar }] = useDisclosure(false);
    const {
        expanded: isFullScreenPlayerExpanded,
        visualizerExpanded: isFullScreenVisualizerExpanded,
    } = useFullScreenPlayerOverlayState();
    const setFullScreenPlayerStore = useSetFullScreenPlayerStore();
    const activeTab = useFullScreenPlayerStore((state) => state.activeTab);
    const windowBarStyle = useWindowBarStyle();
    const navigate = useNavigate();
    const { closeAll, modals } = useModals();

    // Android hardware back button. Native side calls this global and exits the
    // app only when it returns false. Handles overlays/modals first, then
    // navigates through history, then falls back to the default exit behavior.
    useEffect(() => {
        if (!isCapacitorNative()) return;

        const handleBack = () => {
            const win = window as typeof window & {
                __feishinCloseContextMenu?: () => void;
            };

            if (win.__feishinCloseContextMenu) {
                win.__feishinCloseContextMenu();
                return true;
            }

            if (modals.length > 0) {
                closeAll();
                return true;
            }

            if (isFullScreenVisualizerExpanded) {
                setFullScreenPlayerStore({ visualizerExpanded: false });
                return true;
            }

            if (isFullScreenPlayerExpanded) {
                if (activeTab && activeTab !== 'player') {
                    setFullScreenPlayerStore({ activeTab: 'player' });
                    return true;
                }
                setFullScreenPlayerStore({ expanded: false });
                return true;
            }

            if (sidebarOpened) {
                closeSidebar();
                return true;
            }

            const historyIndex = (window.history.state as null | { idx?: number })?.idx ?? 0;
            if (historyIndex > 0) {
                navigate(-1);
                return true;
            }

            return false;
        };

        (window as unknown as { __feishinHandleBack?: () => boolean }).__feishinHandleBack =
            handleBack;

        return () => {
            delete (window as unknown as { __feishinHandleBack?: () => boolean })
                .__feishinHandleBack;
        };
    }, [
        activeTab,
        closeAll,
        closeSidebar,
        isFullScreenPlayerExpanded,
        isFullScreenVisualizerExpanded,
        modals.length,
        navigate,
        setFullScreenPlayerStore,
        sidebarOpened,
    ]);

    return (
        <>
            <div
                className={clsx(styles.layout, {
                    [styles.macos]: windowBarStyle === Platform.MACOS,
                    [styles.shell]: shell,
                    [styles.windows]: windowBarStyle === Platform.WINDOWS,
                })}
                id="mobile-layout"
            >
                {!shell && <WindowBar />}
                <main className={styles.mainContent}>
                    <Suspense fallback={<Spinner container />}>
                        <Outlet />
                    </Suspense>
                </main>
                <PlayerBar />
                {!shell && (
                    <MobileNavbar isLibraryOpen={sidebarOpened} onOpenLibrary={openSidebar} />
                )}
            </div>
            {!shell && (
                <Drawer
                    onClose={closeSidebar}
                    opened={sidebarOpened}
                    position="left"
                    size="320px"
                    styles={{
                        body: {
                            height: '100%',
                            padding: 0,
                        },
                        content: {
                            height: '100%',
                            width: '100%',
                        },
                    }}
                    withCloseButton={false}
                >
                    <MobileSidebar onNavigate={closeSidebar} />
                </Drawer>
            )}
            <AnimatePresence initial={false}>
                {isFullScreenPlayerExpanded && (
                    <div className={styles.fullScreenPlayerOverlay}>
                        <MobileFullscreenPlayer />
                    </div>
                )}
            </AnimatePresence>
            <AnimatePresence initial={false}>
                {isFullScreenVisualizerExpanded && (
                    <div className={styles.fullScreenPlayerOverlay}>
                        <FullScreenVisualizer />
                    </div>
                )}
            </AnimatePresence>
            <ContextMenuController.Root />
        </>
    );
};
