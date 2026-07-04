import { LicenseCategory, RiskLevel } from '../../types/index.js';

export interface SpdxLicenseEntry {
  spdxId: string;
  name: string;
  category: LicenseCategory;
  riskLevel: RiskLevel;
  url?: string;
}

export const SPDX_LICENSES: Map<string, SpdxLicenseEntry> = new Map([
  ['MIT', { spdxId: 'MIT', name: 'MIT License', category: LicenseCategory.PERMISSIVE, riskLevel: RiskLevel.LOW, url: 'https://opensource.org/licenses/MIT' }],
  ['Apache-2.0', { spdxId: 'Apache-2.0', name: 'Apache License 2.0', category: LicenseCategory.PERMISSIVE, riskLevel: RiskLevel.LOW, url: 'https://www.apache.org/licenses/LICENSE-2.0' }],
  ['BSD-2-Clause', { spdxId: 'BSD-2-Clause', name: 'BSD 2-Clause "Simplified" License', category: LicenseCategory.PERMISSIVE, riskLevel: RiskLevel.LOW, url: 'https://opensource.org/licenses/BSD-2-Clause' }],
  ['BSD-3-Clause', { spdxId: 'BSD-3-Clause', name: 'BSD 3-Clause "New" or "Revised" License', category: LicenseCategory.PERMISSIVE, riskLevel: RiskLevel.LOW, url: 'https://opensource.org/licenses/BSD-3-Clause' }],
  ['ISC', { spdxId: 'ISC', name: 'ISC License', category: LicenseCategory.PERMISSIVE, riskLevel: RiskLevel.LOW, url: 'https://opensource.org/licenses/ISC' }],
  ['CC0-1.0', { spdxId: 'CC0-1.0', name: 'Creative Commons Zero v1.0 Universal', category: LicenseCategory.PERMISSIVE, riskLevel: RiskLevel.LOW, url: 'https://creativecommons.org/publicdomain/zero/1.0/' }],
  ['Unlicense', { spdxId: 'Unlicense', name: 'The Unlicense', category: LicenseCategory.PERMISSIVE, riskLevel: RiskLevel.LOW, url: 'https://unlicense.org/' }],
  ['WTFPL', { spdxId: 'WTFPL', name: 'Do What The F*ck You Want To Public License', category: LicenseCategory.PERMISSIVE, riskLevel: RiskLevel.LOW }],
  ['0BSD', { spdxId: '0BSD', name: 'BSD Zero Clause License', category: LicenseCategory.PERMISSIVE, riskLevel: RiskLevel.LOW, url: 'https://opensource.org/licenses/0BSD' }],
  ['BSD-3-Clause-Clear', { spdxId: 'BSD-3-Clause-Clear', name: 'BSD 3-Clause Clear License', category: LicenseCategory.PERMISSIVE, riskLevel: RiskLevel.LOW }],
  ['BSD-4-Clause', { spdxId: 'BSD-4-Clause', name: 'BSD 4-Clause "Original" or "Old" License', category: LicenseCategory.PERMISSIVE, riskLevel: RiskLevel.MEDIUM }],
  ['PostgreSQL', { spdxId: 'PostgreSQL', name: 'PostgreSQL License', category: LicenseCategory.PERMISSIVE, riskLevel: RiskLevel.LOW }],
  ['NCSA', { spdxId: 'NCSA', name: 'University of Illinois/NCSA Open Source License', category: LicenseCategory.PERMISSIVE, riskLevel: RiskLevel.LOW }],
  ['OpenSSL', { spdxId: 'OpenSSL', name: 'OpenSSL License', category: LicenseCategory.PERMISSIVE, riskLevel: RiskLevel.MEDIUM }],
  ['Zlib', { spdxId: 'Zlib', name: 'zlib License', category: LicenseCategory.PERMISSIVE, riskLevel: RiskLevel.LOW, url: 'https://opensource.org/licenses/Zlib' }],
  ['Python-2.0', { spdxId: 'Python-2.0', name: 'Python License 2.0', category: LicenseCategory.PERMISSIVE, riskLevel: RiskLevel.LOW }],
  ['Artistic-2.0', { spdxId: 'Artistic-2.0', name: 'Artistic License 2.0', category: LicenseCategory.PERMISSIVE, riskLevel: RiskLevel.MEDIUM }],
  ['EFL-2.0', { spdxId: 'EFL-2.0', name: 'Eiffel Forum License v2.0', category: LicenseCategory.PERMISSIVE, riskLevel: RiskLevel.LOW }],
  ['FreeBSD', { spdxId: 'FreeBSD', name: 'FreeBSD License', category: LicenseCategory.PERMISSIVE, riskLevel: RiskLevel.LOW }],
  ['BSL-1.0', { spdxId: 'BSL-1.0', name: 'Boost Software License 1.0', category: LicenseCategory.PERMISSIVE, riskLevel: RiskLevel.LOW, url: 'https://www.boost.org/LICENSE_1_0.txt' }],

  ['GPL-2.0-only', { spdxId: 'GPL-2.0-only', name: 'GNU General Public License v2.0 only', category: LicenseCategory.COPYLEFT, riskLevel: RiskLevel.HIGH, url: 'https://www.gnu.org/licenses/gpl-2.0' }],
  ['GPL-2.0-or-later', { spdxId: 'GPL-2.0-or-later', name: 'GNU General Public License v2.0 or later', category: LicenseCategory.COPYLEFT, riskLevel: RiskLevel.HIGH, url: 'https://www.gnu.org/licenses/gpl-2.0' }],
  ['GPL-3.0-only', { spdxId: 'GPL-3.0-only', name: 'GNU General Public License v3.0 only', category: LicenseCategory.COPYLEFT, riskLevel: RiskLevel.CRITICAL, url: 'https://www.gnu.org/licenses/gpl-3.0' }],
  ['GPL-3.0-or-later', { spdxId: 'GPL-3.0-or-later', name: 'GNU General Public License v3.0 or later', category: LicenseCategory.COPYLEFT, riskLevel: RiskLevel.CRITICAL, url: 'https://www.gnu.org/licenses/gpl-3.0' }],
  ['LGPL-2.1-only', { spdxId: 'LGPL-2.1-only', name: 'GNU Lesser General Public License v2.1 only', category: LicenseCategory.COPYLEFT, riskLevel: RiskLevel.MEDIUM, url: 'https://www.gnu.org/licenses/lgpl-2.1' }],
  ['LGPL-2.1-or-later', { spdxId: 'LGPL-2.1-or-later', name: 'GNU Lesser General Public License v2.1 or later', category: LicenseCategory.COPYLEFT, riskLevel: RiskLevel.MEDIUM, url: 'https://www.gnu.org/licenses/lgpl-2.1' }],
  ['LGPL-3.0-only', { spdxId: 'LGPL-3.0-only', name: 'GNU Lesser General Public License v3.0 only', category: LicenseCategory.COPYLEFT, riskLevel: RiskLevel.MEDIUM, url: 'https://www.gnu.org/licenses/lgpl-3.0' }],
  ['LGPL-3.0-or-later', { spdxId: 'LGPL-3.0-or-later', name: 'GNU Lesser General Public License v3.0 or later', category: LicenseCategory.COPYLEFT, riskLevel: RiskLevel.MEDIUM, url: 'https://www.gnu.org/licenses/lgpl-3.0' }],
  ['AGPL-3.0-only', { spdxId: 'AGPL-3.0-only', name: 'GNU Affero General Public License v3.0 only', category: LicenseCategory.COPYLEFT, riskLevel: RiskLevel.CRITICAL, url: 'https://www.gnu.org/licenses/agpl-3.0' }],
  ['AGPL-3.0-or-later', { spdxId: 'AGPL-3.0-or-later', name: 'GNU Affero General Public License v3.0 or later', category: LicenseCategory.COPYLEFT, riskLevel: RiskLevel.CRITICAL, url: 'https://www.gnu.org/licenses/agpl-3.0' }],
  ['MPL-1.1', { spdxId: 'MPL-1.1', name: 'Mozilla Public License 1.1', category: LicenseCategory.COPYLEFT, riskLevel: RiskLevel.MEDIUM, url: 'https://www.mozilla.org/en-US/MPL/1.1/' }],
  ['MPL-2.0', { spdxId: 'MPL-2.0', name: 'Mozilla Public License 2.0', category: LicenseCategory.COPYLEFT, riskLevel: RiskLevel.MEDIUM, url: 'https://www.mozilla.org/en-US/MPL/2.0/' }],
  ['MPL-2.0-no-copyleft-exception', { spdxId: 'MPL-2.0-no-copyleft-exception', name: 'Mozilla Public License 2.0 (no copyleft exception)', category: LicenseCategory.COPYLEFT, riskLevel: RiskLevel.MEDIUM }],
  ['EPL-1.0', { spdxId: 'EPL-1.0', name: 'Eclipse Public License 1.0', category: LicenseCategory.COPYLEFT, riskLevel: RiskLevel.MEDIUM, url: 'https://www.eclipse.org/legal/epl-v10.html' }],
  ['EPL-2.0', { spdxId: 'EPL-2.0', name: 'Eclipse Public License 2.0', category: LicenseCategory.COPYLEFT, riskLevel: RiskLevel.MEDIUM, url: 'https://www.eclipse.org/legal/epl-v20.html' }],
  ['CDDL-1.0', { spdxId: 'CDDL-1.0', name: 'Common Development and Distribution License 1.0', category: LicenseCategory.COPYLEFT, riskLevel: RiskLevel.MEDIUM, url: 'https://spdx.org/licenses/CDDL-1.0.html' }],
  ['CDDL-1.1', { spdxId: 'CDDL-1.1', name: 'Common Development and Distribution License 1.1', category: LicenseCategory.COPYLEFT, riskLevel: RiskLevel.MEDIUM }],
  ['OSL-1.0', { spdxId: 'OSL-1.0', name: 'Open Software License 1.0', category: LicenseCategory.COPYLEFT, riskLevel: RiskLevel.MEDIUM }],
  ['OSL-2.0', { spdxId: 'OSL-2.0', name: 'Open Software License 2.0', category: LicenseCategory.COPYLEFT, riskLevel: RiskLevel.MEDIUM }],
  ['OSL-2.1', { spdxId: 'OSL-2.1', name: 'Open Software License 2.1', category: LicenseCategory.COPYLEFT, riskLevel: RiskLevel.MEDIUM }],
  ['OSL-3.0', { spdxId: 'OSL-3.0', name: 'Open Software License 3.0', category: LicenseCategory.COPYLEFT, riskLevel: RiskLevel.MEDIUM }],
  ['EUPL-1.0', { spdxId: 'EUPL-1.0', name: 'European Union Public License 1.0', category: LicenseCategory.COPYLEFT, riskLevel: RiskLevel.MEDIUM }],
  ['EUPL-1.1', { spdxId: 'EUPL-1.1', name: 'European Union Public License 1.1', category: LicenseCategory.COPYLEFT, riskLevel: RiskLevel.MEDIUM }],
  ['EUPL-1.2', { spdxId: 'EUPL-1.2', name: 'European Union Public License 1.2', category: LicenseCategory.COPYLEFT, riskLevel: RiskLevel.MEDIUM }],
  ['BusL-1.1', { spdxId: 'BusL-1.1', name: 'Business Source License 1.1', category: LicenseCategory.COPYLEFT, riskLevel: RiskLevel.CRITICAL }],
  ['SSPL-1.0', { spdxId: 'SSPL-1.0', name: 'Server Side Public License v1.0', category: LicenseCategory.COPYLEFT, riskLevel: RiskLevel.HIGH }],
  ['Elastic-2.0', { spdxId: 'Elastic-2.0', name: 'Elastic License 2.0', category: LicenseCategory.COPYLEFT, riskLevel: RiskLevel.HIGH }],
  ['MongoDB-1.0', { spdxId: 'MongoDB-1.0', name: 'MongoDB SSPL', category: LicenseCategory.COPYLEFT, riskLevel: RiskLevel.HIGH }],
  ['JSON', { spdxId: 'JSON', name: 'JSON License', category: LicenseCategory.UNKNOWN, riskLevel: RiskLevel.LOW }],
]);

export const LICENSE_ALIASES: Map<string, string> = new Map([
  ['MIT', 'MIT'],
  ['MIT License', 'MIT'],
  ['MIT License (MIT)', 'MIT'],
  ['Apache 2.0', 'Apache-2.0'],
  ['Apache 2', 'Apache-2.0'],
  ['Apache-2.0', 'Apache-2.0'],
  ['Apache License 2.0', 'Apache-2.0'],
  ['BSD', 'BSD-3-Clause'],
  ['BSD License', 'BSD-3-Clause'],
  ['BSD-2-Clause', 'BSD-2-Clause'],
  ['BSD-3-Clause', 'BSD-3-Clause'],
  ['BSD 2-Clause', 'BSD-2-Clause'],
  ['BSD 3-Clause', 'BSD-3-Clause'],
  ['3-Clause BSD', 'BSD-3-Clause'],
  ['2-Clause BSD', 'BSD-2-Clause'],
  ['ISC', 'ISC'],
  ['ISC License', 'ISC'],
  ['CC0', 'CC0-1.0'],
  ['CC0 1.0', 'CC0-1.0'],
  ['Unlicense', 'Unlicense'],
  ['The Unlicense', 'Unlicense'],
  ['GPL', 'GPL-3.0-only'],
  ['GPLv2', 'GPL-2.0-only'],
  ['GPLv3', 'GPL-3.0-only'],
  ['GPL-2.0', 'GPL-2.0-only'],
  ['GPL-3.0', 'GPL-3.0-only'],
  ['LGPL', 'LGPL-3.0-only'],
  ['LGPLv2.1', 'LGPL-2.1-only'],
  ['LGPLv3', 'LGPL-3.0-only'],
  ['AGPL', 'AGPL-3.0-only'],
  ['AGPLv3', 'AGPL-3.0-only'],
  ['MPL', 'MPL-2.0'],
  ['MPL 1.1', 'MPL-1.1'],
  ['MPL 2.0', 'MPL-2.0'],
  ['MPL-1.1', 'MPL-1.1'],
  ['MPL-2.0', 'MPL-2.0'],
  ['EPL', 'EPL-2.0'],
  ['EPL 1.0', 'EPL-1.0'],
  ['EPL 2.0', 'EPL-2.0'],
  ['CDDL', 'CDDL-1.0'],
  ['CDDL 1.0', 'CDDL-1.0'],
  ['CDDL-1.0', 'CDDL-1.0'],
  ['OSL', 'OSL-3.0'],
  ['OSL 1.0', 'OSL-1.0'],
  ['OSL 2.0', 'OSL-2.0'],
  ['OSL 3.0', 'OSL-3.0'],
  ['Zlib', 'Zlib'],
  ['zlib', 'Zlib'],
  ['Python', 'Python-2.0'],
  ['ISC', 'ISC'],
  ['WTFPL', 'WTFPL'],
  ['Public Domain', 'CC0-1.0'],
  ['Proprietary', 'PROPRIETARY'],
  ['Commercial', 'PROPRIETARY'],
  ['UNKNOWN', 'UNKNOWN'],
  ['NOASSERTION', 'NOASSERTION'],
  ['SEE LICENSE IN', 'UNKNOWN'],
  ['SEE LICENCE IN', 'UNKNOWN'],
  ['License', 'UNKNOWN'],
]);

export function getLicenseEntry(spdxId: string): SpdxLicenseEntry | undefined {
  const upper = spdxId.toUpperCase();
  for (const [key, value] of SPDX_LICENSES.entries()) {
    if (key.toUpperCase() === upper) {
      return value;
    }
  }
  return undefined;
}

export function getAliasEntry(alias: string): string | undefined {
  const upper = alias.toUpperCase();
  for (const [key, value] of LICENSE_ALIASES.entries()) {
    if (key.toUpperCase() === upper) {
      return value;
    }
  }
  return undefined;
}

export function getAllLicenses(): SpdxLicenseEntry[] {
  return Array.from(SPDX_LICENSES.values());
}

export function searchLicenses(query: string): SpdxLicenseEntry[] {
  const lowerQuery = query.toLowerCase();
  return getAllLicenses().filter(
    (license) =>
      license.spdxId.toLowerCase().includes(lowerQuery) ||
      license.name.toLowerCase().includes(lowerQuery)
  );
}
