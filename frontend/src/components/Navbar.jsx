import { Link, useNavigate } from "react-router-dom";
import { Briefcase, FileText, LogOut, ShieldCheck } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link
          to={user ? (user.role === "recruiter" ? "/recruiter" : "/candidate") : "/login"}
          className="flex items-center gap-2 text-lg font-semibold text-indigo-700"
        >
          <ShieldCheck className="h-6 w-6" />
          <span>FairScreen AI</span>
        </Link>

        {user ? (
          <nav className="flex items-center gap-5 text-sm font-medium">
            {user.role === "candidate" ? (
              <>
                <Link to="/candidate" className="text-slate-600 hover:text-indigo-700 flex items-center gap-1">
                  <Briefcase className="h-4 w-4" /> Jobs
                </Link>
                <Link to="/candidate/resume" className="text-slate-600 hover:text-indigo-700 flex items-center gap-1">
                  <FileText className="h-4 w-4" /> My Resume
                </Link>
                <Link to="/candidate/builder" className="text-slate-600 hover:text-indigo-700">
                  Build Resume
                </Link>
                <Link to="/candidate/verify" className="text-slate-600 hover:text-indigo-700">
                  Verify Hub
                </Link>
                <Link to="/candidate/reverse-match" className="text-slate-600 hover:text-indigo-700">
                  Reverse Match
                </Link>
                <Link to="/candidate/career" className="text-slate-600 hover:text-indigo-700">
                  Career Paths
                </Link>
                <Link to="/candidate/applications" className="text-slate-600 hover:text-indigo-700">
                  Applications
                </Link>
                <Link to="/candidate/privacy" className="text-slate-600 hover:text-indigo-700">
                  Privacy
                </Link>
              </>
            ) : (
              <>
                <Link to="/recruiter" className="text-slate-600 hover:text-indigo-700">
                  Dashboard
                </Link>
                <Link to="/recruiter/email-intake" className="text-slate-600 hover:text-indigo-700">
                  Email Intake
                </Link>
                <Link to="/recruiter/fairness" className="text-slate-600 hover:text-indigo-700">
                  Fairness Audit
                </Link>
                <Link to="/recruiter/jobs/new" className="text-slate-600 hover:text-indigo-700">
                  Post Job
                </Link>
              </>
            )}

            <div className="flex items-center gap-3 border-l border-slate-200 pl-4">
              <div className="text-right">
                <div className="text-xs font-semibold text-slate-800">{user.name}</div>
                <div className="text-[11px] uppercase tracking-wide text-slate-400">
                  {user.role}
                </div>
              </div>
              <button
                onClick={handleLogout}
                className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100"
                title="Logout"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </nav>
        ) : (
          <div className="flex items-center gap-3 text-sm font-medium">
            <Link to="/login" className="text-slate-600 hover:text-indigo-700">
              Login
            </Link>
            <Link
              to="/register"
              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-white hover:bg-indigo-700"
            >
              Register
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}
