import { lazy, Suspense, useMemo } from 'react';

import { useListContext } from '/@/renderer/context/list-context';
import { ListFilters, ListFiltersTitle } from '/@/renderer/features/shared/components/list-filters';
import { ListWithSidebarContainer } from '/@/renderer/features/shared/components/list-with-sidebar-container';
import { SaveAsCollectionButton } from '/@/renderer/features/shared/components/save-as-collection-button';
import { useSongListFilters } from '/@/renderer/features/songs/hooks/use-song-list-filters';
import { useIsMobile } from '/@/renderer/hooks/use-is-mobile';
import { ItemListSettings, useCurrentServer, useListSettings } from '/@/renderer/store';
import { isCapacitorNative } from '/@/renderer/utils/is-capacitor';
import { ScrollArea } from '/@/shared/components/scroll-area/scroll-area';
import { Spinner } from '/@/shared/components/spinner/spinner';
import { Stack } from '/@/shared/components/stack/stack';
import { LibraryItem, SongListQuery } from '/@/shared/types/domain-types';
import {
    ItemListKey,
    ListDisplayType,
    ListPaginationType,
    TableColumn,
} from '/@/shared/types/types';

const SongListInfiniteGrid = lazy(() =>
    import('/@/renderer/features/songs/components/song-list-infinite-grid').then((module) => ({
        default: module.SongListInfiniteGrid,
    })),
);
const SongListPaginatedGrid = lazy(() =>
    import('/@/renderer/features/songs/components/song-list-paginated-grid').then((module) => ({
        default: module.SongListPaginatedGrid,
    })),
);
const SongListInfiniteTable = lazy(() =>
    import('/@/renderer/features/songs/components/song-list-infinite-table').then((module) => ({
        default: module.SongListInfiniteTable,
    })),
);
const SongListPaginatedTable = lazy(() =>
    import('/@/renderer/features/songs/components/song-list-paginated-table').then((module) => ({
        default: module.SongListPaginatedTable,
    })),
);

export const SongListContent = () => {
    return (
        <>
            <SongListFilters />
            <SongListSuspenseContainer />
        </>
    );
};

const SongListFilters = () => {
    return (
        <ListWithSidebarContainer.SidebarPortal>
            <Stack h="100%" style={{ minHeight: 0 }}>
                <ListFiltersTitle itemType={LibraryItem.SONG} />
                <ScrollArea style={{ flex: 1, minHeight: 0 }}>
                    <ListFilters itemType={LibraryItem.SONG} />
                </ScrollArea>
                <Stack p="sm">
                    <SaveAsCollectionButton fullWidth itemType={LibraryItem.SONG} />
                </Stack>
            </Stack>
        </ListWithSidebarContainer.SidebarPortal>
    );
};

const SongListSuspenseContainer = () => {
    const { display, grid, itemsPerPage, pagination, table } = useListSettings(ItemListKey.SONG);

    const { customFilters } = useListContext();

    return (
        <Suspense fallback={<Spinner container />}>
            <SongListView
                display={display}
                grid={grid}
                itemsPerPage={itemsPerPage}
                overrideQuery={customFilters}
                pagination={pagination}
                table={table}
            />
        </Suspense>
    );
};

export type OverrideSongListQuery = Omit<Partial<SongListQuery>, 'limit' | 'startIndex'>;

export const SongListView = ({
    display,
    grid,
    itemsPerPage,
    overrideQuery,
    pagination,
    table,
}: ItemListSettings & { overrideQuery?: OverrideSongListQuery }) => {
    const server = useCurrentServer();
    const { pageKey } = useListContext();
    const isMobile = useIsMobile() || isCapacitorNative();

    const { query } = useSongListFilters(pageKey as ItemListKey);

    // Mobile: continuous scroll instead of paginated pages.
    const effectivePagination = isMobile ? ListPaginationType.INFINITE : pagination;

    // Mobile: slim the table down to cover art + title + duration so it fits narrow screens.
    const effectiveTable = useMemo((): ItemListSettings['table'] => {
        if (!isMobile) return table;
        return {
            ...table,
            autoFitColumns: true,
            columns: [
                {
                    align: 'start' as const,
                    autoSize: true,
                    id: TableColumn.TITLE_COMBINED,
                    isEnabled: true,
                    pinned: null,
                    width: 300,
                },
                {
                    align: 'end' as const,
                    autoSize: false,
                    id: TableColumn.DURATION,
                    isEnabled: true,
                    pinned: null,
                    width: 60,
                },
            ],
        };
    }, [table, isMobile]);

    const mergedQuery = useMemo(() => {
        if (!overrideQuery) {
            return query;
        }

        return {
            ...query,
            ...overrideQuery,
            sortBy: overrideQuery.sortBy || query.sortBy,
            sortOrder: overrideQuery.sortOrder || query.sortOrder,
        };
    }, [query, overrideQuery]);

    switch (display) {
        case ListDisplayType.GRID: {
            switch (effectivePagination) {
                case ListPaginationType.INFINITE:
                    return (
                        <SongListInfiniteGrid
                            gap={grid.itemGap}
                            itemsPerPage={itemsPerPage}
                            itemsPerRow={grid.itemsPerRowEnabled ? grid.itemsPerRow : undefined}
                            query={mergedQuery}
                            serverId={server.id}
                            size={grid.size}
                        />
                    );
                case ListPaginationType.PAGINATED:
                    return (
                        <SongListPaginatedGrid
                            gap={grid.itemGap}
                            itemsPerPage={itemsPerPage}
                            itemsPerRow={grid.itemsPerRowEnabled ? grid.itemsPerRow : undefined}
                            query={mergedQuery}
                            serverId={server.id}
                            size={grid.size}
                        />
                    );
                default:
                    return null;
            }
        }
        case ListDisplayType.TABLE: {
            switch (effectivePagination) {
                case ListPaginationType.INFINITE:
                    return (
                        <SongListInfiniteTable
                            autoFitColumns={effectiveTable.autoFitColumns}
                            columns={effectiveTable.columns}
                            enableAlternateRowColors={effectiveTable.enableAlternateRowColors}
                            enableHeader={effectiveTable.enableHeader}
                            enableHorizontalBorders={effectiveTable.enableHorizontalBorders}
                            enableRowHoverHighlight={effectiveTable.enableRowHoverHighlight}
                            enableVerticalBorders={effectiveTable.enableVerticalBorders}
                            itemsPerPage={itemsPerPage}
                            query={mergedQuery}
                            serverId={server.id}
                            size={effectiveTable.size}
                        />
                    );
                case ListPaginationType.PAGINATED:
                    return (
                        <SongListPaginatedTable
                            autoFitColumns={effectiveTable.autoFitColumns}
                            columns={effectiveTable.columns}
                            enableAlternateRowColors={effectiveTable.enableAlternateRowColors}
                            enableHeader={effectiveTable.enableHeader}
                            enableHorizontalBorders={effectiveTable.enableHorizontalBorders}
                            enableRowHoverHighlight={effectiveTable.enableRowHoverHighlight}
                            enableVerticalBorders={effectiveTable.enableVerticalBorders}
                            itemsPerPage={itemsPerPage}
                            query={mergedQuery}
                            serverId={server.id}
                            size={effectiveTable.size}
                        />
                    );
                default:
                    return null;
            }
        }
    }

    return null;
};
