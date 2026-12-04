import React, { useState, useEffect } from 'react';
import {
  X,
  Bookmark,
  Search,
  Trash2,
  Share2,
  Lock,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../toast/ToastContext';
import { getSavedHuntQueries, deleteSavedHuntQuery } from '../../services/api';
import { IThreatHuntQuery, IStructuredHuntQuery } from '../../types/detection';
import { MotionDrawer, ConfirmActionModal } from '../common';

interface SavedQueriesDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectQuery: (query: IStructuredHuntQuery, name: string) => void;
}

export const SavedQueriesDrawer: React.FC<SavedQueriesDrawerProps> = ({
  isOpen,
  onClose,
  onSelectQuery,
}) => {
  const { authFetch } = useAuth();
  const { toast } = useToast();
  const [queries, setQueries] = useState<IThreatHuntQuery[]>([]);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const fetchQueries = async () => {
    setIsLoading(true);
    try {
      const data = await getSavedHuntQueries(authFetch);
      setQueries(data);
    } catch (err: any) {
      toast.error(err.message || 'Failed to load saved queries', 'Error Loading Queries');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchQueries();
    }
  }, [isOpen]);

  const [pendingDeleteQuery, setPendingDeleteQuery] = useState<{ id: string; name: string } | null>(null);
  const [isDeletingQuery, setIsDeletingQuery] = useState(false);

  const handleDelete = (id: string, name: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setPendingDeleteQuery({ id, name });
  };

  const executeDeleteQuery = async () => {
    if (!pendingDeleteQuery) return;
    setIsDeletingQuery(true);
    try {
      await deleteSavedHuntQuery(authFetch, pendingDeleteQuery.id);
      setQueries((prev) => prev.filter((q) => q._id !== pendingDeleteQuery.id));
      toast.success(`Saved query "${pendingDeleteQuery.name}" has been removed.`, 'Query Deleted');
      setPendingDeleteQuery(null);
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete saved query', 'Delete Failed');
    } finally {
      setIsDeletingQuery(false);
    }
  };

  const filtered = queries.filter(
    (q) =>
      q.name.toLowerCase().includes(search.toLowerCase()) ||
      (q.description && q.description.toLowerCase().includes(search.toLowerCase())) ||
      q.tags?.some((t) => t.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <MotionDrawer
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClassName="max-w-lg"
      ariaLabel="Saved Threat Hunt Queries"
      className="text-foreground"
    >
      {/* Drawer Header */}
      <div className="p-6 border-b border-border bg-muted/40 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="p-2 rounded-xl bg-amber-500/10 text-amber-500 border border-amber-500/20">
            <Bookmark className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-foreground tracking-tight">
              Saved Threat Hunt Queries
            </h2>
            <p className="text-xs text-muted-foreground">
              Load, inspect, or manage reusable investigation hunting patterns.
            </p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-2 text-muted-foreground hover:text-foreground rounded-lg hover:bg-muted transition"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Search */}
      <div className="p-4 border-b border-border bg-muted/20">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search saved queries or tags..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-card border border-border text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-foreground/50"
          />
        </div>
      </div>

      {/* Queries List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {isLoading ? (
          <div className="text-center py-12 text-xs text-muted-foreground">
            Loading saved queries...
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-12 text-xs text-muted-foreground">
            <Bookmark className="w-8 h-8 mx-auto mb-2 opacity-30 text-amber-500" />
            No saved hunt queries found.
          </div>
        ) : (
          filtered.map((item) => (
            <div
              key={item._id}
              onClick={() => {
                onSelectQuery(item.query, item.name);
                onClose();
              }}
              className="p-4 rounded-xl bg-card border border-border hover:border-[var(--glass-border-highlight)] active:scale-[0.985] cursor-pointer transition-[transform,border-color,background-color] duration-[110ms] ease-[cubic-bezier(0.23,1,0.32,1)] space-y-2 group shadow-sm"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-foreground group-hover:text-primary transition">
                    {item.name}
                  </h3>
                  {item.description && (
                    <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                      {item.description}
                    </p>
                  )}
                </div>
                <div className="flex items-center space-x-1.5" onClick={(e) => e.stopPropagation()}>
                  <button
                    onClick={(e) => handleDelete(item._id, item.name, e)}
                    className="p-1.5 text-muted-foreground hover:text-red-500 transition"
                    title="Delete query"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="text-[11px] font-mono text-muted-foreground bg-muted/40 p-2 rounded-lg border border-border truncate">
                <span className="text-primary font-bold">{item.query?.group_operator || 'AND'}</span>:{' '}
                {item.query?.conditions?.map((c) => `${c.field} ${c.operator} "${c.value}"`).join(', ') || 'No conditions'}
              </div>

              <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-1">
                <div className="flex items-center space-x-2">
                  {item.is_shared ? (
                    <span className="inline-flex items-center space-x-1 text-emerald-600 dark:text-emerald-400">
                      <Share2 className="w-3 h-3" />
                      <span>Shared</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center space-x-1 text-muted-foreground">
                      <Lock className="w-3 h-3" />
                      <span>Private</span>
                    </span>
                  )}
                  <span>•</span>
                  <span>by {item.owner || 'analyst'}</span>
                </div>

                {item.tags && item.tags.length > 0 && (
                  <div className="flex items-center space-x-1">
                    {item.tags.slice(0, 2).map((t, idx) => (
                      <span key={idx} className="px-1.5 py-0.5 rounded bg-muted text-foreground text-[10px] border border-border">
                        #{t}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      <ConfirmActionModal
        isOpen={Boolean(pendingDeleteQuery)}
        title="Delete saved hunt query"
        description={`Remove saved query "${pendingDeleteQuery?.name || ''}"?`}
        confirmLabel="Delete Query"
        variant="danger"
        isLoading={isDeletingQuery}
        onConfirm={executeDeleteQuery}
        onCancel={() => setPendingDeleteQuery(null)}
      />
    </MotionDrawer>
  );
};
