"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { signOut } from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import { Button } from "@/components/ui/button";
import { PluginList } from "@/components/PluginList";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { collection, collectionGroup, serverTimestamp, query, where, onSnapshot, doc, writeBatch } from "firebase/firestore";
import { Plus, LogOut } from "lucide-react";

import { SharedNotepad } from "@/components/SharedNotepad";
import { VideoCalendar, type CalendarVideo } from "@/components/VideoCalendar";
import Link from "next/link";
import { useTeamSession } from "@/hooks/useTeamSession";
import { toast } from "@/components/Toaster";
import { youtubeUrl } from "@/lib/videoUrl";

type Plugin = CalendarVideo & {
  order?: number;
  createdAt?: { toMillis: () => number };
  createdByUid: string;
  videoUrl: string;
};

export default function Home() {
  const session = useTeamSession();
  if (!session) return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  return <HomeContent key={session.user.uid} session={session} />;
}

function HomeContent({ session }: { session: NonNullable<ReturnType<typeof useTeamSession>> }) {
  const { user, profile } = session;
  const isSuperAdmin = profile.role === "superadmin";
  const isAdmin = isSuperAdmin || profile.role === "admin";
  const router = useRouter();
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [newPluginName, setNewPluginName] = useState("");
  const [newPluginVideo, setNewPluginVideo] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [ownedPlugins, setOwnedPlugins] = useState<Plugin[]>([]);
  const [joinedPlugins, setJoinedPlugins] = useState<Record<string, Plugin>>({});
  const [memberPluginIds, setMemberPluginIds] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(searchQuery), 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    const base = collection(db, "plugins");
    const own = isSuperAdmin ? base : query(base, where("createdByUid", "==", user.uid));
    return onSnapshot(own, (snapshot) => {
      setOwnedPlugins(snapshot.docs.map((plugin) => ({ ...plugin.data(), id: plugin.id }) as Plugin));
    }, (error) => console.error("Error fetching plugins:", error));
  }, [user, isSuperAdmin]);

  useEffect(() => {
    const listeners = new Map<string, () => void>();
    const unsubscribe = onSnapshot(query(collectionGroup(db, "members"), where("uid", "==", user.uid)), (snapshot) => {
      const ids = new Set(snapshot.docs.flatMap(({ ref }) => {
        const plugin = ref.parent.parent;
        return plugin?.parent.path === "plugins" ? [plugin.id] : [];
      }));
      setMemberPluginIds(ids);
      if (isSuperAdmin) return;
      for (const [id, stop] of listeners) {
        if (ids.has(id)) continue;
        stop();
        listeners.delete(id);
        setJoinedPlugins((plugins) => Object.fromEntries(Object.entries(plugins).filter(([key]) => key !== id)));
      }
      for (const id of ids) {
        if (listeners.has(id)) continue;
        const remove = () => setJoinedPlugins((plugins) =>
          Object.fromEntries(Object.entries(plugins).filter(([key]) => key !== id)));
        listeners.set(id, onSnapshot(doc(db, "plugins", id), (plugin) => {
          if (plugin.exists()) setJoinedPlugins((plugins) => ({ ...plugins, [id]: { ...plugin.data(), id } as Plugin }));
          else remove();
        }, remove));
      }
    }, (error) => console.error("Error fetching memberships:", error));
    return () => {
      unsubscribe();
      listeners.forEach((stop) => stop());
    };
  }, [user, isSuperAdmin]);

  const plugins = Object.values({
    ...joinedPlugins,
    ...Object.fromEntries(ownedPlugins.map((plugin) => [plugin.id, plugin])),
  }).sort((a, b) => (a.order ?? Number.MIN_SAFE_INTEGER) - (b.order ?? Number.MIN_SAFE_INTEGER)
    || (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
  const memberPlugins = plugins.filter((plugin) => memberPluginIds.has(plugin.id)
    || (!isSuperAdmin && plugin.createdByUid === user.uid));
  const filteredPlugins = plugins.filter((plugin) =>
    plugin.name.toLowerCase().includes(debouncedQuery.toLowerCase()));

  const handleReorder = async (reorderedPlugins: Plugin[]) => {
    if (!isSuperAdmin) return;
    
    try {
      const batch = writeBatch(db);

      reorderedPlugins.forEach((plugin, index) => {
        const pluginRef = doc(db, "plugins", plugin.id);
        batch.update(pluginRef, { order: index });
      });

      await batch.commit();
    } catch (error) {
      console.error("Error reordering plugins:", error);
    }
  };
  const handleLogout = async () => {
    await signOut(auth);
    router.push("/auth");
  };

  const handleAddPlugin = async (e: React.FormEvent) => {
    e.preventDefault();
    const video = youtubeUrl(newPluginVideo);
    if (!newPluginName.trim()) return;
    if (!video) {
      toast("Enter a valid HTTPS YouTube link.");
      return;
    }

    setSubmitting(true);
    try {
      const pluginRef = doc(collection(db, "plugins"));
      const batch = writeBatch(db);
      batch.set(pluginRef, {
        name: newPluginName.trim(),
        videoUrl: video.href,
        description: null,
        createdByUid: user.uid,
        createdByName: profile.displayName,
        createdAt: serverTimestamp(),
      });
      batch.set(doc(pluginRef, "members", user.uid), {
        uid: user.uid,
        displayName: profile.displayName,
        role: "owner",
        joinedAt: serverTimestamp(),
      });
      await batch.commit();
      setIsAddOpen(false);
      setNewPluginName("");
      setNewPluginVideo("");
    } catch (error) {
      console.error("Error adding plugin:", error);
    } finally {
      setSubmitting(false);
    }
  };


  return (
    <div className="min-h-screen bg-[#1e1e24] text-white font-sans overflow-x-hidden">
      {/* Header */}
      <header className="py-8 px-4 flex flex-col items-center gap-6 relative">
        <h1 className="text-5xl text-[#a8e6cf] tracking-wider drop-shadow-md text-center">
          Blume Plugins
        </h1>

        {/* User Profile - Responsive */}
        <div className="flex items-center gap-4 mt-2 flex-wrap justify-center 2xl:absolute 2xl:top-8 2xl:right-8 2xl:mt-0">

          {isAdmin && <SharedNotepad />}
          {isAdmin && (
            <Link href="/roleplay-mods" className="text-slate-400 hover:text-[#a8e6cf] transition-colors font-medium text-sm lg:text-base whitespace-nowrap">
              Roleplay Mods
            </Link>
          )}
          {isSuperAdmin && (
            <Link href="/potential-videos" className="text-slate-400 hover:text-[#a8e6cf] transition-colors font-medium text-sm lg:text-base whitespace-nowrap">
              Potansiyel Videolar
            </Link>
          )}
          <div className="flex items-center gap-2">
            <span className="text-xl lg:text-2xl font-bold text-white">{profile.displayName}</span>
            {isSuperAdmin && (
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/40 font-semibold tracking-wide shadow-sm">
                Superadmin
              </span>
            )}
            {!isSuperAdmin && isAdmin && (
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/40 font-semibold tracking-wide shadow-sm">
                Admin
              </span>
            )}
          </div>
          <Button variant="ghost" size="icon" onClick={handleLogout} title="Logout" className="text-slate-400 hover:text-white hover:bg-transparent">
            <LogOut className="w-6 h-6" />
          </Button>
        </div>

        {/* Filters Removed */}
      </header>

      <main className="max-w-7xl mx-auto p-4 md:p-6 space-y-6">
        <VideoCalendar videos={memberPlugins} />

        {/* Stats and Search */}
        <div className="flex flex-col md:flex-row items-center justify-between gap-4 border-b border-slate-700 pb-4">
          <h2 className="text-xl text-slate-300 font-medium w-full md:w-auto text-center md:text-left">
            {filteredPlugins.length} Plugins
          </h2>

          <div className="flex flex-col sm:flex-row items-center gap-4 w-full md:w-auto">
            <Input
              placeholder="Search..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-[#2b2b30] border-slate-600 text-white placeholder:text-slate-500 w-full md:w-64 text-base"
            />
            {isAdmin && (
              <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
                <DialogTrigger asChild>
                  <Button className="bg-[#2d936c] hover:bg-[#237a58] text-white w-full sm:w-auto">
                    <Plus className="w-4 h-4 mr-2" /> Add
                  </Button>
                </DialogTrigger>
                <DialogContent className="bg-[#2b2b30] border-slate-600 text-white w-[95vw] max-w-lg rounded-lg">
                  <DialogHeader>
                    <DialogTitle>Add New Plugin</DialogTitle>
                  </DialogHeader>
                  <form onSubmit={handleAddPlugin} className="space-y-4 mt-4">
                    <div className="space-y-2">
                      <Label htmlFor="name">Plugin Name</Label>
                      <Input
                        id="name"
                        value={newPluginName}
                        onChange={(e) => setNewPluginName(e.target.value)}
                        required
                        className="bg-[#1e1e24] border-slate-600 text-base"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="video">Video URL</Label>
                      <Input
                        id="video"
                        value={newPluginVideo}
                        onChange={(e) => setNewPluginVideo(e.target.value)}
                        placeholder="https://youtube.com/..."
                        required
                        className="bg-[#1e1e24] border-slate-600 text-base"
                      />
                    </div>
                    <Button type="submit" className="w-full bg-[#2d936c] hover:bg-[#237a58]" disabled={submitting}>
                      {submitting ? "Adding..." : "Add Plugin"}
                    </Button>
                  </form>
                </DialogContent>
              </Dialog>
            )}
            <div className="flex items-center gap-2">
              {/* User info moved to header */}
            </div>
          </div>
        </div>

        <PluginList
          plugins={filteredPlugins}
          isAdmin={isAdmin}
          isSuperAdmin={isSuperAdmin}
          canReorder={isSuperAdmin}
          onReorder={handleReorder}
        />
      </main>
    </div>
  );
}
