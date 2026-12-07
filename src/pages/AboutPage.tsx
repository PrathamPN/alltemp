import React from 'react';
import { Link } from 'react-router-dom';
import { DAKSHINA_KANNADA_TALUKS } from '../types/directory';

export function AboutPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <p className="text-xs font-medium tracking-widest uppercase text-[#9A6B2F]">
        About This Directory
      </p>
      <h1 className="mt-2 font-serif text-4xl sm:text-5xl font-semibold text-[#1E1815] leading-tight">
        Preserving the Sacred Geography of Mangalore &amp; Dakshina Kannada
      </h1>
      <p className="mt-5 text-base text-[#5C514A] leading-relaxed">
        The Tulunadu Devasthana &amp; Daivasthana Directory is a public digital archive and
        interactive regional atlas dedicated to documenting historical temples, Daivasthanas,
        Garodis, Bhoota Kola ritual grounds, Nagabanas, Jain Basadis, and sacred cultural heritage
        sites across Dakshina Kannada.
      </p>

      <div className="mt-10 space-y-10 border-t border-[#E2D9CB] pt-10">
        <section>
          <h2 className="font-serif text-3xl font-semibold text-[#1E1815]">
            Data Accuracy &amp; Verification Standards
          </h2>
          <div className="mt-4 space-y-4 text-[15px] text-[#2C2521] leading-relaxed">
            <p>
              Cultural and religious records deserve care and honesty. This directory follows strict
              reliability principles:
            </p>
            <ul className="list-disc pl-5 space-y-2.5 text-[#5C514A]">
              <li>
                <strong className="text-[#1E1815]">No fabricated entries:</strong> Temple names,
                coordinates, histories, phone numbers, and festival timings are never invented. Any
                unverified or unavailable detail is explicitly marked as{' '}
                <em>“Information not available.”</em>
              </li>
              <li>
                <strong className="text-[#1E1815]">Transparent provenance:</strong> Every entry
                clearly distinguishes between <em>Verified Records</em> (checked against district
                heritage registries and primary documentation), <em>Community Verified</em> updates
                reviewed by administrators, and <em>Unverified Drafts</em> discovered via the
                OpenStreetMap Overpass API.
              </li>
              <li>
                <strong className="text-[#1E1815]">Panchanga festival dates:</strong> Annual Jathre,
                Brahmakalashotsava, Nagara Panchami, and Daiva Nema dates in coastal Karnataka
                follow traditional lunar and solar calendars rather than fixed Gregorian dates.
                Every calendar listing carries a verification date and seasonal notice.
              </li>
              <li>
                <strong className="text-[#1E1815]">Moderation before publication:</strong> Visitor
                suggestions, date corrections, and photographs enter a pending review queue and
                appear publicly only after administrator approval.
              </li>
            </ul>
          </div>
        </section>

        <section className="pt-8 border-t border-[#E2D9CB]">
          <h2 className="font-serif text-3xl font-semibold text-[#1E1815]">
            Geographic Coverage across Dakshina Kannada
          </h2>
          <p className="mt-3 text-sm text-[#5C514A] leading-relaxed">
            Initially focused on Mangalore city and surrounding villages, the directory spans all
            eight taluks of Dakshina Kannada district:
          </p>
          <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
            {DAKSHINA_KANNADA_TALUKS.map((taluk) => (
              <Link
                key={taluk}
                to={`/explore?taluk=${encodeURIComponent(taluk)}`}
                className="p-3.5 bg-white border border-[#E2D9CB] hover:border-[#9A6B2F] rounded-md text-sm font-medium text-[#1E1815] transition-colors text-center"
              >
                {taluk}
              </Link>
            ))}
          </div>
        </section>

        <section className="pt-8 border-t border-[#E2D9CB] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[#1E1815]">
              Participate in Documentation
            </h2>
            <p className="mt-1 text-sm text-[#5C514A]">
              Contribute village temple records, historical notes, or verified festival dates.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/contribute"
              className="px-4 py-2.5 text-sm font-medium text-[#FAF7F2] bg-[#7C1D26] hover:bg-[#5F141C] rounded-md transition-colors"
            >
              Submit Information
            </Link>
            <Link
              to="/admin"
              className="px-4 py-2.5 text-sm font-medium text-[#1E1815] bg-white border border-[#D8CCBA] hover:border-[#9A6B2F] rounded-md transition-colors"
            >
              Admin Portal
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
