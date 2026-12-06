import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import {
    RiAlbumFill,
    RiAlbumLine,
    RiHome6Fill,
    RiHome6Line,
    RiSearchFill,
    RiSearchLine,
    RiSettings2Fill,
    RiSettings2Line,
} from 'react-icons/ri';
import { generatePath, Link, useLocation } from 'react-router';

import styles from './mobile-navbar.module.css';

import { AppRoute } from '/@/renderer/router/routes';
import { LibraryItem } from '/@/shared/types/domain-types';

const SEARCH_ROUTE = generatePath(AppRoute.SEARCH, { itemType: LibraryItem.SONG });

const LIBRARY_ROUTE_PREFIXES = ['/favorites', '/library', '/now-playing', '/playlists', '/radio'];

interface MobileNavbarProps {
    isLibraryOpen: boolean;
    onOpenLibrary: () => void;
}

export const MobileNavbar = ({ isLibraryOpen, onOpenLibrary }: MobileNavbarProps) => {
    const { t } = useTranslation();
    const location = useLocation();
    const path = location.pathname;

    const isHome = path === AppRoute.HOME;
    const isSearch = path.startsWith('/search');
    const isSettings = path.startsWith(AppRoute.SETTINGS);
    const isLibrary =
        isLibraryOpen || LIBRARY_ROUTE_PREFIXES.some((prefix) => path.startsWith(prefix));

    return (
        <nav className={styles.navbar}>
            <Link className={styles.item} to={AppRoute.HOME}>
                <span className={clsx(styles.icon, { [styles.active]: isHome })}>
                    {isHome ? <RiHome6Fill size="1.35rem" /> : <RiHome6Line size="1.35rem" />}
                </span>
                <span className={clsx(styles.label, { [styles.active]: isHome })}>
                    {t('page.sidebar.home')}
                </span>
            </Link>

            <Link className={styles.item} to={SEARCH_ROUTE}>
                <span className={clsx(styles.icon, { [styles.active]: isSearch })}>
                    {isSearch ? <RiSearchFill size="1.35rem" /> : <RiSearchLine size="1.35rem" />}
                </span>
                <span className={clsx(styles.label, { [styles.active]: isSearch })}>
                    {t('page.sidebar.search')}
                </span>
            </Link>

            <button className={styles.item} onClick={onOpenLibrary} type="button">
                <span className={clsx(styles.icon, { [styles.active]: isLibrary })}>
                    {isLibrary ? <RiAlbumFill size="1.35rem" /> : <RiAlbumLine size="1.35rem" />}
                </span>
                <span className={clsx(styles.label, { [styles.active]: isLibrary })}>
                    {t('page.sidebar.myLibrary')}
                </span>
            </button>

            <Link className={styles.item} to={AppRoute.SETTINGS}>
                <span className={clsx(styles.icon, { [styles.active]: isSettings })}>
                    {isSettings ? (
                        <RiSettings2Fill size="1.35rem" />
                    ) : (
                        <RiSettings2Line size="1.35rem" />
                    )}
                </span>
                <span className={clsx(styles.label, { [styles.active]: isSettings })}>
                    {t('page.sidebar.settings')}
                </span>
            </Link>
        </nav>
    );
};
