package com.nexora.browser.automation

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class WorkflowPlannerRepeatedAssignmentTest {
    private fun profile(id: String, name: String, proxyEntryId: String = "") =
        WorkflowProfileSnapshot(
            id = id,
            name = name,
            proxyType = if (proxyEntryId.isBlank()) "NONE" else "HTTP",
            proxyHost = if (proxyEntryId.isBlank()) "" else "assigned.example",
            proxyPort = if (proxyEntryId.isBlank()) 0 else 8080,
            proxyEntryId = proxyEntryId,
            deviceId = "pixel"
        )

    private fun proxy(id: String, createdAt: Long) =
        WorkflowProxySnapshot(id, id, "HTTP", "$id.example", 8080, createdAt)

    // A21: the available pool included proxies already assigned to
    // other profiles, so running the workflow again after adding a
    // profile could pair the new profile with an in-use proxy.
    @Test fun aProxyAlreadyAssignedToAnotherProfileIsNotReused() {
        val profiles = listOf(
            profile("p1", "Alpha"),
            profile("p3", "Gamma", proxyEntryId = "x1")
        )
        val preview = WorkflowPlanner.assignUnassignedProxies(
            profiles,
            listOf(proxy("x1", 1L), proxy("x2", 2L))
        )
        assertEquals(1, preview.assignments.size)
        assertEquals("p1", preview.assignments[0].profileId)
        assertEquals("x2", preview.assignments[0].proxyId)
    }

    @Test fun repeatedExecutionsKeepAssignmentsUnique() {
        val proxies = listOf(proxy("x1", 1L), proxy("x2", 2L), proxy("x3", 3L))
        val assignedProxyIds = mutableListOf<String>()
        var profiles = listOf(profile("p1", "Alpha"))

        repeat(3) { round ->
            val preview = WorkflowPlanner.assignUnassignedProxies(profiles, proxies)
            assertTrue(
                "round $round must not reuse an assigned proxy: ${preview.assignments}",
                preview.assignments.none { it.proxyId in assignedProxyIds }
            )
            assignedProxyIds += preview.assignments.map { it.proxyId }
            // Apply the preview, then a new unassigned profile arrives.
            profiles = profiles.map { p ->
                val assignment = preview.assignments.firstOrNull { it.profileId == p.id }
                if (assignment == null) p else profile(p.id, p.name, proxyEntryId = assignment.proxyId)
            } + profile("p${round + 2}", "New${round + 2}")
        }
        assertEquals(listOf("x1", "x2", "x3"), assignedProxyIds)
    }

    @Test fun whenEveryProxyIsAssignedNothingIsPaired() {
        val profiles = listOf(
            profile("p1", "Alpha"),
            profile("p3", "Gamma", proxyEntryId = "x1")
        )
        val preview = WorkflowPlanner.assignUnassignedProxies(profiles, listOf(proxy("x1", 1L)))
        assertTrue(preview.assignments.isEmpty())
    }
}
