import {
	BUSINESS_TRIP_PARTICIPANTS, BUSINESS_TRIP_PLAN, type ProcessParticipant,
} from './BusinessTripPlan'

export interface ApplicationVersion {
	number: number
	createdAt: number
	note: string
	plan?: typeof BUSINESS_TRIP_PLAN
	participants: ProcessParticipant[]
	documentViewRoles: Record<string, string>
}

export interface VersionedApplication {
	id: string
	createdAt?: number
	activeVersion: number
	versions: ApplicationVersion[]
}

export function initialVersions(demo: boolean, createdAt: number, participants?: ProcessParticipant[]) {
	const first: ApplicationVersion = {
		number: 1,
		createdAt,
		note: '',
		plan: demo ? structuredClone(BUSINESS_TRIP_PLAN) : undefined,
		participants: (participants ?? (demo ? BUSINESS_TRIP_PARTICIPANTS : [])).map(entry => ({ ...entry })),
		documentViewRoles: {},
	}
	return { activeVersion: 1, versions: [first] }
}

export function migrateVersions(application: VersionedApplication, demoId: string, demoDate: number) {
	if (application.versions?.length) return
	const legacy = application as VersionedApplication & {
		version?: string
		processParticipants?: ProcessParticipant[]
	}
	const demo = application.id === demoId
	Object.assign(application, initialVersions(
		demo, application.createdAt ?? (demo ? demoDate : Date.now()), legacy.processParticipants
	))
	delete legacy.version
	delete legacy.processParticipants
}

export function nextVersion(application: VersionedApplication) {
	return Math.max(...application.versions.map(version => version.number)) + 1
}

export function copyVersion(application: VersionedApplication, source: ApplicationVersion, note: string) {
	const number = nextVersion(application)
	const snapshot: ApplicationVersion = JSON.parse(JSON.stringify(source))
	application.versions.push({
		...snapshot,
		number,
		createdAt: Date.now(),
		note: note.trim(),
	})
	application.activeVersion = number
}
