"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signInWithEmailAndPassword, signOut } from "firebase/auth";
import { getTeamProfile, loginEmail } from "@/lib/team";
import { auth } from "@/lib/firebaseAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { AlertCircle } from "lucide-react";

export default function AuthPage() {
    const [name, setName] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const router = useRouter();

    const handleAuth = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!name.trim() || !password.trim()) return;

        setLoading(true);
        setError("");

        try {
            const { user } = await signInWithEmailAndPassword(auth, loginEmail(name), password);
            if (!(await getTeamProfile(user))) {
                await signOut(auth);
                setError("This account has no team access.");
                return;
            }
            router.replace("/");
        } catch {
            setError("Sign-in failed. Check your username and password.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-[#1e1e24] p-4">
            <Card className="w-full max-w-md bg-[#2b2b30] border-slate-600 text-white shadow-xl">
                <CardHeader className="space-y-2">
                    <CardTitle className="text-2xl text-[#a8e6cf] tracking-wide text-center">
                        Welcome Back
                    </CardTitle>
                    <CardDescription className="text-slate-400 text-center">
                        Enter your credentials to continue
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handleAuth} className="space-y-4">
                        <div className="space-y-4">
                            <div className="space-y-2">
                                <label htmlFor="username" className="text-sm font-medium text-slate-300">Username</label>
                                <Input
                                    id="username"
                                    autoComplete="username"
                                    placeholder="e.g. johndoe"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    disabled={loading}
                                    required
                                    className="bg-[#1e1e24] border-slate-600 text-white placeholder:text-slate-500 h-11"
                                />
                            </div>
                            <div className="space-y-2">
                                <label htmlFor="password" className="text-sm font-medium text-slate-300">Password</label>
                                <Input
                                    id="password"
                                    autoComplete="current-password"
                                    type="password"
                                    placeholder="••••••••"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    disabled={loading}
                                    required
                                    className="bg-[#1e1e24] border-slate-600 text-white placeholder:text-slate-500 h-11"
                                />
                            </div>
                        </div>

                        {error && (
                            <div className="text-red-400 text-sm flex items-center gap-2 bg-red-900/20 p-3 rounded-md border border-red-900/50">
                                <AlertCircle className="w-4 h-4 shrink-0" />
                                {error}
                            </div>
                        )}

                        <Button type="submit" className="w-full bg-[#2d936c] hover:bg-[#237a58] text-white font-bold h-11" disabled={loading}>
                            {loading ? "Please wait..." : "Sign In"}
                        </Button>

                    </form>
                </CardContent>
            </Card>
        </div>
    );
}
