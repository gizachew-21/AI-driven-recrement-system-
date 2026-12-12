/**
 * eligibilityChecker.js
 * ─────────────────────
 * Hard knockout filter for job eligibility criteria.
 *
 * These checks run BEFORE skill scoring. A candidate who fails ANY criterion
 * is disqualified regardless of their skill match score.
 *
 * Supported criteria (all optional — null/none means "no restriction"):
 *   graduationYearMin  — candidate must have graduated in this year or later
 *   graduationYearMax  — candidate must have graduated in this year or earlier
 *   ageMin             — candidate must be at least this age
 *   ageMax             — candidate must be at most this age
 *   minimumEducation   — candidate must have at least this education level
 */

'use strict';

// Education level hierarchy — higher index = higher qualification
const EDUCATION_LEVELS = ['none', 'certificate', 'diploma', 'degree', 'masters', 'phd'];

const EDUCATION_LABELS = {
  none:        'No requirement',
  certificate: 'Certificate',
  diploma:     'Diploma',
  degree:      'Bachelor\'s Degree',
  masters:     'Master\'s Degree',
  phd:         'PhD / Doctorate',
};

/**
 * Returns true if candidateLevel meets or exceeds the required level.
 */
function meetsEducationRequirement(candidateLevel, requiredLevel) {
  const cIdx = EDUCATION_LEVELS.indexOf(candidateLevel || 'none');
  const rIdx = EDUCATION_LEVELS.indexOf(requiredLevel  || 'none');
  return cIdx >= rIdx;
}

/**
 * Check whether a candidate meets a job's hard eligibility criteria.
 *
 * @param {object} user     — Mongoose User document (needs dateOfBirth, graduationYear, educationLevel)
 * @param {object} job      — Mongoose Job document (needs eligibilityCriteria)
 * @returns {{ eligible: boolean, reasons: string[] }}
 *   eligible — true if all criteria pass (or no criteria set)
 *   reasons  — human-readable list of failed criteria (empty when eligible)
 */
function checkEligibility(user, job) {
  const criteria = job.eligibilityCriteria || {};
  const reasons = [];

  const { graduationYearMin, graduationYearMax, ageMin, ageMax, minimumEducation } = criteria;
  const hasCriteria =
    graduationYearMin != null || graduationYearMax != null ||
    ageMin != null || ageMax != null ||
    (minimumEducation && minimumEducation !== 'none');

  // No criteria set — everyone is eligible
  if (!hasCriteria) return { eligible: true, reasons: [] };

  // ── Education level check ─────────────────────────────────────────────────
  if (minimumEducation && minimumEducation !== 'none') {
    const candidateEdu = user.educationLevel || 'none';
    if (!meetsEducationRequirement(candidateEdu, minimumEducation)) {
      const requiredLabel  = EDUCATION_LABELS[minimumEducation]  || minimumEducation;
      const candidateLabel = EDUCATION_LABELS[candidateEdu]      || candidateEdu;
      reasons.push(
        `This job requires a minimum of ${requiredLabel}. ` +
        (candidateEdu === 'none'
          ? 'Please add your education level in your profile.'
          : `Your current education level (${candidateLabel}) does not meet this requirement.`)
      );
    }
  }

  // ── Graduation year check ─────────────────────────────────────────────────
  if (graduationYearMin != null || graduationYearMax != null) {
    const gradYear = user.graduationYear;

    if (gradYear == null) {
      reasons.push(
        'Graduation year not provided. This job requires candidates to have graduated ' +
        buildYearRangeLabel(graduationYearMin, graduationYearMax) + '.'
      );
    } else {
      if (graduationYearMin != null && gradYear < graduationYearMin) {
        reasons.push(
          `You graduated in ${gradYear}, but this job requires graduation in ${graduationYearMin} or later.`
        );
      }
      if (graduationYearMax != null && gradYear > graduationYearMax) {
        reasons.push(
          `You graduated in ${gradYear}, but this job only accepts candidates who graduated in ${graduationYearMax} or earlier.`
        );
      }
    }
  }

  // ── Age check ─────────────────────────────────────────────────────────────
  if (ageMin != null || ageMax != null) {
    const dob = user.dateOfBirth;

    if (!dob) {
      reasons.push(
        'Date of birth not provided. This job has an age requirement of ' +
        buildAgeRangeLabel(ageMin, ageMax) + '.'
      );
    } else {
      const age = calculateAge(new Date(dob));

      if (ageMin != null && age < ageMin) {
        reasons.push(
          `Your age (${age}) is below the minimum required age of ${ageMin} for this position.`
        );
      }
      if (ageMax != null && age > ageMax) {
        reasons.push(
          `Your age (${age}) exceeds the maximum allowed age of ${ageMax} for this position.`
        );
      }
    }
  }

  return { eligible: reasons.length === 0, reasons };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function calculateAge(dob) {
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const monthDiff = today.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
    age--;
  }
  return age;
}

function buildYearRangeLabel(min, max) {
  if (min && max) return `between ${min} and ${max}`;
  if (min) return `in ${min} or later`;
  if (max) return `in ${max} or earlier`;
  return '';
}

function buildAgeRangeLabel(min, max) {
  if (min && max) return `${min}–${max} years`;
  if (min) return `at least ${min} years`;
  if (max) return `at most ${max} years`;
  return '';
}

module.exports = { checkEligibility, calculateAge, meetsEducationRequirement, EDUCATION_LEVELS, EDUCATION_LABELS };
