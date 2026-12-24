import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import Navbar from "./components/Navbar";
import ProtectedRoute from "./components/ProtectedRoute";
import Login from "./pages/Login";
import Register from "./pages/Register";
import JobBoard from "./pages/candidate/JobBoard";
import UploadResume from "./pages/candidate/UploadResume";
import ResumeBuilder from "./pages/candidate/ResumeBuilder";
import VerifyProfile from "./pages/candidate/VerifyProfile";
import ReverseMatch from "./pages/candidate/ReverseMatch";
import CareerTimeMachine from "./pages/candidate/CareerTimeMachine";
import PrivacyControls from "./pages/candidate/PrivacyControls";
import MyApplications from "./pages/candidate/MyApplications";
import RecruiterDashboard from "./pages/recruiter/RecruiterDashboard";
import PostJob from "./pages/recruiter/PostJob";
import RankedCandidates from "./pages/recruiter/RankedCandidates";
import CandidateDetail from "./pages/recruiter/CandidateDetail";
import FairnessDashboard from "./pages/recruiter/FairnessDashboard";
import EmailIntake from "./pages/recruiter/EmailIntake";

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={user.role === "recruiter" ? "/recruiter" : "/candidate"} replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="min-h-screen bg-slate-50">
          <Navbar />
          <main className="mx-auto max-w-6xl px-4 py-8">
            <Routes>
              <Route path="/" element={<HomeRedirect />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />

              {/* Candidate Routes */}
              <Route
                path="/candidate"
                element={
                  <ProtectedRoute role="candidate">
                    <JobBoard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/candidate/resume"
                element={
                  <ProtectedRoute role="candidate">
                    <UploadResume />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/candidate/builder"
                element={
                  <ProtectedRoute role="candidate">
                    <ResumeBuilder />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/candidate/verify"
                element={
                  <ProtectedRoute role="candidate">
                    <VerifyProfile />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/candidate/reverse-match"
                element={
                  <ProtectedRoute role="candidate">
                    <ReverseMatch />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/candidate/career"
                element={
                  <ProtectedRoute role="candidate">
                    <CareerTimeMachine />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/candidate/applications"
                element={
                  <ProtectedRoute role="candidate">
                    <MyApplications />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/candidate/privacy"
                element={
                  <ProtectedRoute role="candidate">
                    <PrivacyControls />
                  </ProtectedRoute>
                }
              />

              {/* Recruiter Routes */}
              <Route
                path="/recruiter"
                element={
                  <ProtectedRoute role="recruiter">
                    <RecruiterDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/recruiter/jobs/new"
                element={
                  <ProtectedRoute role="recruiter">
                    <PostJob />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/recruiter/jobs/:jobId/candidates"
                element={
                  <ProtectedRoute role="recruiter">
                    <RankedCandidates />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/recruiter/applications/:id"
                element={
                  <ProtectedRoute role="recruiter">
                    <CandidateDetail />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/recruiter/fairness"
                element={
                  <ProtectedRoute role="recruiter">
                    <FairnessDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/recruiter/email-intake"
                element={
                  <ProtectedRoute role="recruiter">
                    <EmailIntake />
                  </ProtectedRoute>
                }
              />
            </Routes>
          </main>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
