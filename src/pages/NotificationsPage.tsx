import { useEffect, useState } from 'react';
import Navbar from '@/components/layout/Navbar';
import { useNotificationStore } from '@/store/notificationStore';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Bell, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function NotificationsPage() {
  const navigate = useNavigate();
  const {
    notifications,
    allNotifications,
    unreadCount,
    load,
    read,
    markAllAsRead,
    readAll,
    deleteAll,
  } = useNotificationStore();
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const handleDeleteAll = async () => {
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await deleteAll();
      setDeleteDialogOpen(false);
    } catch (error) {
      setDeleteError(
        error instanceof Error ? error.message : 'Could not delete notifications. Please try again.'
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-background">
      <Navbar />
      <div className="max-w-5xl mx-auto pt-14 md:pt-16 pb-16 md:pb-6 px-3 sm:px-4">
        <Card className="overflow-hidden">
          <CardHeader className="flex-row items-center justify-between">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-muted-foreground" />
              <CardTitle className="text-base md:text-lg">Notifications</CardTitle>
            </div>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="text-xs"
                  onClick={() => readAll().catch(() => markAllAsRead())}
                >
                  Mark all as read
                </Button>
              )}
              {allNotifications.length > 0 && (
                <AlertDialog
                  open={deleteDialogOpen}
                  onOpenChange={(open) => {
                    if (!isDeleting) {
                      setDeleteDialogOpen(open);
                      if (!open) setDeleteError(null);
                    }
                  }}
                >
                  <AlertDialogTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="text-xs text-destructive hover:text-destructive"
                      onClick={() => setDeleteError(null)}
                    >
                      <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                      Delete all
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Delete all notifications?</AlertDialogTitle>
                      <AlertDialogDescription>
                        This permanently removes all your notifications. This action cannot be undone.
                      </AlertDialogDescription>
                      {deleteError && (
                        <p role="alert" className="text-sm text-destructive">
                          {deleteError}
                        </p>
                      )}
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
                      <AlertDialogAction
                        disabled={isDeleting}
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                        onClick={(event) => {
                          event.preventDefault();
                          void handleDeleteAll();
                        }}
                      >
                        {isDeleting ? 'Deleting…' : 'Delete all'}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[70vh]">
              {notifications.length === 0 ? (
                <div className="py-10 text-center text-sm text-muted-foreground">
                  No notifications yet
                </div>
              ) : (
                <div className="divide-y">
                  {notifications.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      className={`w-full text-left p-3 transition-colors ${
                        n.isRead ? 'hover:bg-muted/40' : 'bg-blue-50/60 hover:bg-blue-50'
                      }`}
                      onClick={() => {
                        read(n.id).catch(() => {});
                        if (n.actionUrl) navigate(n.actionUrl);
                      }}
                    >
                      <div className="text-sm font-semibold">{n.title}</div>
                      <div className="text-sm text-muted-foreground">{n.message}</div>
                    </button>
                  ))}
                </div>
              )}
            </ScrollArea>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
