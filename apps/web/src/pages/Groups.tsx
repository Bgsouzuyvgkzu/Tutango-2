import { useState } from "react";
import {
  ArrowRight,
  BookOpen,
  HeartHandshake,
  LockKeyhole,
  Plus,
  School,
  ShieldCheck,
  Users,
} from "lucide-react";
import { SectionTitle, Modal } from "../components/ui";
import Kiro from "../components/Kiro";
export default function Groups() {
  const [info, setInfo] = useState(false);
  return (
    <div className="page-enter">
      <SectionTitle
        eyebrow="BETTER TOGETHER"
        title="Big ideas love a little company."
        description="Your friends, your questions, and a shared space to make sense of things."
      />
      <section className="circles-hero">
        <div>
          <span className="eyebrow">YOUR PEOPLE. YOUR PACE.</span>
          <h2>
            A little study circle.
            <br />A lot of possibility.
          </h2>
          <p>
            Trade helpful notes. Untangle a tricky idea.
            <br />
            Celebrate the moment it finally clicks.
          </p>
          <button className="button primary" onClick={() => setInfo(true)}>
            <Plus size={17} />
            Create a study circle
          </button>
          <span className="circles-private">
            <LockKeyhole size={13} />
            Invite-only. Private by design.
          </span>
        </div>
        <div className="circles-art">
          <span className="circle-avatar a1">Aa</span>
          <span className="circle-avatar a2">x²</span>
          <span className="circle-avatar a3">?</span>
          <span className="circle-avatar a4">✦</span>
          <Kiro size={178} />
        </div>
      </section>
      <div className="community-features">
        <div className="card">
          <div className="round-icon mint">
            <Users />
          </div>
          <h3>A circle you choose.</h3>
          <p>
            Anyone can use Tutango. Your study circle will be a private group of
            people you invite, independent of school partnerships.
          </p>
        </div>
        <div className="card">
          <div className="round-icon lavender">
            <ShieldCheck />
          </div>
          <h3>Keep the conversation yours.</h3>
          <p>
            Messages and attachments will be encrypted for group members.
            Invitations, key changes, and reporting must pass security
            validation before messaging opens.
          </p>
        </div>
        <div className="card">
          <div className="round-icon peach">
            <School />
          </div>
          <h3>Room for your classroom.</h3>
          <p>
            Verified school spaces will connect classmates and teachers when
            partnerships begin. Your personal notes remain your own.
          </p>
        </div>
      </div>
      <div className="integration-notice">
        <LockKeyhole size={18} />
        <div>
          <strong>Community messaging is not connected yet.</strong>
          <p>
            This preview sends no messages, creates no public profiles, and does
            not simulate other students.
          </p>
        </div>
      </div>
      {info && (
        <Modal
          title="A private circle needs a secure foundation"
          onClose={() => setInfo(false)}
        >
          <div className="vault-form">
            <div className="round-icon mint">
              <HeartHandshake />
            </div>
            <p>
              Circles open after cloud authentication, membership controls, and
              the audited group-encryption integration are connected. We won’t
              substitute an unencrypted chat for that promise.
            </p>
            <button
              className="button secondary full"
              onClick={() => setInfo(false)}
            >
              Back to my space
              <ArrowRight size={16} />
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
