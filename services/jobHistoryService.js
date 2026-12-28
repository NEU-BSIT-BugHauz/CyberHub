// Keep job history data consistent between the management and profile views.
async function getJobHistory(queryable, empno, includeDeleted = false) {
  const result = await queryable.query(
    `SELECT h.empno, h.jobcode, j.jobdesc, h.deptcode, d.deptname,
            to_char(h.effdate, 'YYYY-MM-DD') AS effdate, h.salary::text AS salary,
            h.is_deleted, h.stamp,
            to_char(h.deleted_at, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS deleted_at,
            h.deleted_by
     FROM jobhistory h
     JOIN job j ON j.jobcode = h.jobcode
     LEFT JOIN department d ON d.deptcode = h.deptcode
     WHERE h.empno = $1 AND h.is_deleted = $2
     ORDER BY h.effdate DESC, h.jobcode DESC`,
    [empno, Boolean(includeDeleted)]
  );
  return result.rows;
}

// The schema stores assignments, not a promotion/demotion flag. Classify
// changes by comparing consecutive assignments without guessing job seniority.
function buildTimeline(history, employee, currentEffdate, asOf) {
  const chronological = [...history].reverse();
  return chronological.map((record, index) => {
    const previous = chronological[index - 1];
    let eventType = 'initial_assignment';
    if (previous) {
      const jobChanged = previous.jobcode !== record.jobcode;
      const departmentChanged = (previous.deptcode ?? null) !== (record.deptcode ?? null);
      if (jobChanged && departmentChanged) eventType = 'job_department_change';
      else if (departmentChanged) eventType = 'transfer';
      else if (jobChanged) eventType = 'job_change';
      else if ((previous.salary ?? null) !== (record.salary ?? null)) eventType = 'salary_adjustment';
      else eventType = 'assignment';
    }
    let timelineStatus = 'historical';
    if (employee.sepdate && record.effdate > employee.sepdate) {
      timelineStatus = 'after_separation';
    } else if (record.effdate > asOf) {
      timelineStatus = 'scheduled';
    } else if (record.effdate === currentEffdate && record.jobcode === employee.jobcode) {
      timelineStatus = employee.sepdate ? 'last_assignment' : 'current';
    }
    return { ...record, event_type: eventType, timeline_status: timelineStatus };
  }).reverse();
}

module.exports = { getJobHistory, buildTimeline };
