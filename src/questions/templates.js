// The course: 50 worlds of 10 levels. Each world has 5 skills, and each skill is a question pattern.
// A skill is [title, function]. The function returns [question, SQL, hint, tables, options].
// options.ord: row order matters. options.ties: the value sorted on, which must be unique.
const o = (ties, more) => ({ ord: true, ties, ...more });
export const RANKS = ['Bronze', 'Silver', 'Gold', 'Platinum', 'Emerald', 'Ruby', 'Sapphire', 'Diamond', 'Master', 'Legend'];
export const LEVELS_PER_RANK = 50;

const W = (title, idea, bad, good, why, skills) => ({ title, idea, mistake: { bad, good, why }, skills });
export const WORLDS = [
  // ---------- Bronze
  W('First queries', 'A table is like a sheet with rows and columns. SELECT says which columns you want. FROM says which table to read.', 'SELECT name players', 'SELECT name FROM players', 'FROM is missing, so SQL cannot tell which table to read.', [
    ['One column', (x) => [`Show the ${x.col} of every ${x.ent}.`, `SELECT ${x.col} FROM ${x.E}`, 'Write SELECT, the column, FROM, then the table.', 'E']],
    ['Two columns', (x) => [`Show the ${x.col} and ${x.colB} of every ${x.ent}.`, `SELECT ${x.col}, ${x.colB} FROM ${x.E}`, 'Put a comma between column names.', 'E']],
    ['Three columns', (x) => [`Show the name, ${x.colC} and ${x.colD} of every ${x.ent}.`, `SELECT name, ${x.colC}, ${x.colD} FROM ${x.E}`, 'Use a comma between columns, but not after the last one.', 'E']],
    ['Every column', (x) => [`Show every column of the ${x.any.name} table.`, `SELECT * FROM ${x.any.name}`, 'The star * means all columns.', x.any.key]],
    ['Another table', (x) => [`From the ${x.oth.name} table, show the ${x.oth.a} and ${x.oth.b} of every row.`, `SELECT ${x.oth.a}, ${x.oth.b} FROM ${x.oth.name}`, 'Only the table name after FROM changes.', x.oth.key]],
  ]),
  W('No repeats', 'The same value can appear in many rows. DISTINCT shows each different value only once.', 'SELECT role DISTINCT FROM players', 'SELECT DISTINCT role FROM players', 'DISTINCT goes straight after SELECT.', [
    ['Different values', (x) => [`Show each different ${x.cat} only once.`, `SELECT DISTINCT ${x.cat} FROM ${x.E}`, 'Add DISTINCT after SELECT.', 'E']],
    ['Different numbers', (x) => [`Show each different ${x.fk} in the ${x.E} table only once.`, `SELECT DISTINCT ${x.fk} FROM ${x.E}`, 'DISTINCT works on numbers too.', 'E']],
    ['Different ids in a list', (x) => [`Which values of ${x.vfk} are in the ${x.V} table? Show each one once.`, `SELECT DISTINCT ${x.vfk} FROM ${x.V}`, `Read the ${x.V} table and remove repeats.`, 'V']],
    ['Different places', (x) => [`Show each different ${x.attr} in the ${x.D} table only once.`, `SELECT DISTINCT ${x.attr} FROM ${x.D}`, 'Two rows can share the same value.', 'D']],
    ['Different pairs', (x) => [`Show each different pair of ${x.fk} and ${x.cat} only once.`, `SELECT DISTINCT ${x.fk}, ${x.cat} FROM ${x.E}`, 'DISTINCT compares the whole row, not one column.', 'E']],
  ]),
  W('Maths on columns', 'SELECT can do maths. Use + - * and % on number columns, and the result becomes a new column.', 'SELECT name, runs x 2 FROM players', 'SELECT name, runs * 2 FROM players', 'Multiply is written with *, not x.', [
    ['Add', (x) => [`Show each ${x.ent}'s name and ${x.n1} plus ${x.k5}.`, `SELECT name, ${x.n1} + ${x.k5} FROM ${x.E}`, 'Use + after the column name.', 'E']],
    ['Subtract', (x) => [`Show each ${x.ent}'s name and ${x.n2} minus ${x.k5}.`, `SELECT name, ${x.n2} - ${x.k5} FROM ${x.E}`, 'Use - after the column name.', 'E']],
    ['Multiply', (x) => [`Show each ${x.ent}'s name and ${x.n2} times ${x.k3}.`, `SELECT name, ${x.n2} * ${x.k3} FROM ${x.E}`, 'Use * to multiply.', 'E']],
    ['Remainder', (x) => [`Show each ${x.ent}'s name and the remainder when ${x.n1} is divided by ${x.k3}.`, `SELECT name, ${x.n1} % ${x.k3} FROM ${x.E}`, '% gives what is left after dividing.', 'E']],
    ['Two steps', (x) => [`From ${x.V}, show each id and ${x.amt} times ${x.k3}, plus ${x.k5}.`, `SELECT id, ${x.amt} * ${x.k3} + ${x.k5} FROM ${x.V}`, 'Multiplying happens before adding.', 'V']],
  ]),
  W('Working with text', 'Functions change text. Write the function name, then the column inside brackets, like UPPER(name).', "SELECT UPPER name FROM players", 'SELECT UPPER(name) FROM players', 'A function always needs brackets.', [
    ['Capital letters', (x) => [`Show each ${x.ent}'s name in capital letters.`, `SELECT UPPER(name) FROM ${x.E}`, 'UPPER makes text capital.', 'E']],
    ['Small letters', (x) => [`Show each ${x.ent}'s name, and ${x.ep} ${x.cat} in small letters.`, `SELECT name, LOWER(${x.cat}) FROM ${x.E}`, 'LOWER makes text small.', 'E']],
    ['Count letters', (x) => [`Show each ${x.ent}'s name and the number of letters in it.`, `SELECT name, LENGTH(name) FROM ${x.E}`, 'LENGTH counts the characters.', 'E']],
    ['Part of a text', (x) => [`Show each ${x.ent}'s name and the first ${x.k3} letters of it.`, `SELECT name, SUBSTR(name, 1, ${x.k3}) FROM ${x.E}`, 'SUBSTR(name, 1, 3) starts at letter 1 and takes 3.', 'E']],
    ['Join text', (x) => [`Show one column that joins the name and ${x.cat} like this: ${x.e0.name} - ${x.e0.cat}`, `SELECT name || ' - ' || ${x.cat} FROM ${x.E}`, '|| joins pieces of text.', 'E']],
  ]),
  W('Filter by number', 'WHERE keeps only the rows that pass a test. It comes after FROM.', 'SELECT name WHERE runs > 50 FROM players', 'SELECT name FROM players WHERE runs > 50', 'WHERE comes after FROM, not before it.', [
    ['Above', (x) => [`Show the names of ${x.ents} with ${x.n2} above ${x.b}.`, `SELECT name FROM ${x.E} WHERE ${x.n2} > ${x.b}`, '> means above. The value itself is not included.', 'E']],
    ['Below', (x) => [`Show the name and ${x.n1} of ${x.ents} with ${x.n1} below ${x.a}.`, `SELECT name, ${x.n1} FROM ${x.E} WHERE ${x.n1} < ${x.a}`, '< means below.', 'E']],
    ['Or more', (x) => [`Show the names of ${x.ents} with ${x.n2} of ${x.b} or more.`, `SELECT name FROM ${x.E} WHERE ${x.n2} >= ${x.b}`, '>= includes the value itself.', 'E']],
    ['Or less', (x) => [`Show the name and ${x.n2} of ${x.ents} with ${x.n1} of ${x.a} or less.`, `SELECT name, ${x.n2} FROM ${x.E} WHERE ${x.n1} <= ${x.a}`, '<= includes the value itself.', 'E']],
    ['Filter another table', (x) => [`From ${x.V}, show the id and ${x.amt} of rows with ${x.amt} above ${x.m}.`, `SELECT id, ${x.amt} FROM ${x.V} WHERE ${x.amt} > ${x.m}`, 'WHERE works the same on every table.', 'V']],
  ]),
  // ---------- Silver
  W('Filter by text', "To compare text, put the value inside single quotes: role = 'Batter'.", 'SELECT name FROM players WHERE role = Batter', "SELECT name FROM players WHERE role = 'Batter'", 'Without quotes, SQL thinks Batter is a column.', [
    ['Equal to', (x) => [`Show the names of ${x.ents} whose ${x.cat} is ${x.c}.`, `SELECT name FROM ${x.E} WHERE ${x.cat} = '${x.c}'`, 'Use = and single quotes.', 'E']],
    ['Find one row', (x) => [`Show the ${x.cat} and ${x.n2} of ${x.e0.name}.`, `SELECT ${x.cat}, ${x.n2} FROM ${x.E} WHERE name = '${x.e0.name}'`, 'Filter by name.', 'E']],
    ['Not equal', (x) => [`Show the names of ${x.ents} whose ${x.cat} is not ${x.c}.`, `SELECT name FROM ${x.E} WHERE ${x.cat} <> '${x.c}'`, '<> means not equal.', 'E']],
    ['Filter by place', (x) => [`Show the names of ${x.dims} in ${x.city}.`, `SELECT name FROM ${x.D} WHERE ${x.attr} = '${x.city}'`, `Use the ${x.attr} column of ${x.D}.`, 'D']],
    ['Filter then transform', (x) => [`For ${x.ents} whose ${x.cat} is ${x.c}, show the name and ${x.n2} times ${x.k3}.`, `SELECT name, ${x.n2} * ${x.k3} FROM ${x.E} WHERE ${x.cat} = '${x.c}'`, 'Maths goes in SELECT and the test goes in WHERE.', 'E']],
  ]),
  W('AND', 'AND joins two tests. A row is kept only when both are true.', 'WHERE runs > 50, age < 30', 'WHERE runs > 50 AND age < 30', 'Tests are joined with AND, not a comma.', [
    ['Text and number', (x) => [`Show the names of ${x.ents} whose ${x.cat} is ${x.c} and whose ${x.n2} is above ${x.lo}.`, `SELECT name FROM ${x.E} WHERE ${x.cat} = '${x.c}' AND ${x.n2} > ${x.lo}`, 'Write one full test on each side of AND.', 'E']],
    ['Two numbers', (x) => [`Show the names of ${x.ents} with ${x.n1} above ${x.a} and ${x.n2} below ${x.hi}.`, `SELECT name FROM ${x.E} WHERE ${x.n1} > ${x.a} AND ${x.n2} < ${x.hi}`, 'Both tests must be true.', 'E']],
    ['Inside a range', (x) => [`Show the names of ${x.ents} with ${x.n2} above ${x.lo} and below ${x.hi}.`, `SELECT name FROM ${x.E} WHERE ${x.n2} > ${x.lo} AND ${x.n2} < ${x.hi}`, 'Repeat the column name in both tests.', 'E']],
    ['Not this, and that', (x) => [`Show the names of ${x.ents} whose ${x.cat} is not ${x.c} and whose ${x.n1} is ${x.a} or less.`, `SELECT name FROM ${x.E} WHERE ${x.cat} <> '${x.c}' AND ${x.n1} <= ${x.a}`, 'Use <> in the first test.', 'E']],
    ['Three tests', (x) => [`Show the names of ${x.ents} whose ${x.cat} is not ${x.c}, with ${x.n1} above ${x.a0} and ${x.n2} above ${x.lo}.`, `SELECT name FROM ${x.E} WHERE ${x.cat} <> '${x.c}' AND ${x.n1} > ${x.a0} AND ${x.n2} > ${x.lo}`, 'You can use AND more than once.', 'E']],
  ]),
  W('OR and brackets', 'OR keeps a row when at least one test is true. AND runs before OR, so use brackets to group the OR part.', "WHERE role = 'Batter' OR 'Bowler'", "WHERE role = 'Batter' OR role = 'Bowler'", 'Each side of OR needs a full test.', [
    ['Either value', (x) => [`Show the names of ${x.ents} whose ${x.cat} is ${x.c} or ${x.c2}.`, `SELECT name FROM ${x.E} WHERE ${x.cat} = '${x.c}' OR ${x.cat} = '${x.c2}'`, 'Write the column name on both sides.', 'E']],
    ['Either number', (x) => [`Show the names of ${x.ents} with ${x.n1} below ${x.a} or ${x.n2} above ${x.hi}.`, `SELECT name FROM ${x.E} WHERE ${x.n1} < ${x.a} OR ${x.n2} > ${x.hi}`, 'One true test is enough.', 'E']],
    ['Text or number', (x) => [`Show the names of ${x.ents} whose ${x.cat} is ${x.c} or whose ${x.n2} is above ${x.b}.`, `SELECT name FROM ${x.E} WHERE ${x.cat} = '${x.c}' OR ${x.n2} > ${x.b}`, 'The two tests can use different columns.', 'E']],
    ['Brackets first', (x) => [`Show the names of ${x.ents} with ${x.n2} above ${x.lo} whose ${x.cat} is ${x.c} or ${x.c2}.`, `SELECT name FROM ${x.E} WHERE ( ${x.cat} = '${x.c}' OR ${x.cat} = '${x.c2}' ) AND ${x.n2} > ${x.lo}`, 'Put the OR part in brackets.', 'E']],
    ['Brackets last', (x) => [`Show the names of ${x.ents} with ${x.n1} above ${x.a0} that also have a ${x.cat} of ${x.c} or ${x.n2} above ${x.b}.`, `SELECT name FROM ${x.E} WHERE ${x.n1} > ${x.a0} AND ( ${x.cat} = '${x.c}' OR ${x.n2} > ${x.b} )`, 'The bracket is checked as one test.', 'E']],
  ]),
  W('BETWEEN and IN', 'BETWEEN checks a range and includes both ends. IN checks a list of values.', 'WHERE runs BETWEEN 50, 90', 'WHERE runs BETWEEN 50 AND 90', 'BETWEEN needs AND between the two values.', [
    ['Range', (x) => [`Show the names of ${x.ents} with ${x.n2} from ${x.lo} to ${x.hi}, including both.`, `SELECT name FROM ${x.E} WHERE ${x.n2} BETWEEN ${x.lo} AND ${x.hi}`, 'BETWEEN low AND high.', 'E']],
    ['Range in another table', (x) => [`From ${x.V}, show the id and ${x.amt} of rows with ${x.amt} from ${x.m} to ${x.mh}, including both.`, `SELECT id, ${x.amt} FROM ${x.V} WHERE ${x.amt} BETWEEN ${x.m} AND ${x.mh}`, 'The smaller number goes first.', 'V']],
    ['List of values', (x) => [`Show the names of ${x.ents} whose ${x.cat} is ${x.c}, ${x.c2} or ${x.c3}.`, `SELECT name FROM ${x.E} WHERE ${x.cat} IN ('${x.c}', '${x.c2}', '${x.c3}')`, 'IN is shorter than many ORs.', 'E']],
    ['List and number', (x) => [`Show the names of ${x.ents} whose ${x.cat} is ${x.c} or ${x.c2}, with ${x.n2} above ${x.lo}. Use IN.`, `SELECT name FROM ${x.E} WHERE ${x.cat} IN ('${x.c}', '${x.c2}') AND ${x.n2} > ${x.lo}`, 'IN needs no extra brackets around it.', 'E']],
    ['Range and text', (x) => [`Show the names of ${x.ents} whose ${x.cat} is not ${x.c}, with ${x.n2} from ${x.lo} to ${x.hi}, including both.`, `SELECT name FROM ${x.E} WHERE ${x.cat} <> '${x.c}' AND ${x.n2} BETWEEN ${x.lo} AND ${x.hi}`, 'The second AND belongs to BETWEEN.', 'E']],
  ]),
  W('LIKE patterns', 'LIKE searches inside text. % stands for any letters, and _ stands for exactly one letter.', "WHERE name = 'A%'", "WHERE name LIKE 'A%'", 'The % sign only works with LIKE, not with =.', [
    ['Starts with', (x) => [`Show the names of ${x.ents} whose name starts with ${x.L}.`, `SELECT name FROM ${x.E} WHERE name LIKE '${x.L}%'`, 'Put % after the letter.', 'E']],
    ['Ends with', (x) => [`Show the names of ${x.ents} whose name ends with ${x.Z}.`, `SELECT name FROM ${x.E} WHERE name LIKE '%${x.Z}'`, 'Put % before the letter.', 'E']],
    ['Contains', (x) => [`Show the names of ${x.ents} that have the letter ${x.M} anywhere in the name, capital or small.`, `SELECT name FROM ${x.E} WHERE LOWER(name) LIKE '%${x.M}%'`, 'Use LOWER so capital letters also match, with % on both sides.', 'E']],
    ['Second letter', (x) => [`Show the names of ${x.ents} whose second letter is ${x.S}.`, `SELECT name FROM ${x.E} WHERE name LIKE '_${x.S}%'`, '_ skips exactly one letter.', 'E']],
    ['Pattern and number', (x) => [`Show the names of ${x.ents} with ${x.n2} above ${x.lo} that have the letter ${x.M} anywhere in the name, capital or small.`, `SELECT name FROM ${x.E} WHERE LOWER(name) LIKE '%${x.M}%' AND ${x.n2} > ${x.lo}`, 'Join LIKE to another test with AND.', 'E']],
  ]),
  // ---------- Gold
  W('NOT', 'NOT turns a test around. It works with IN, BETWEEN and LIKE.', "WHERE role IS NOT IN ('Batter')", "WHERE role NOT IN ('Batter')", 'Write NOT IN, without IS.', [
    ['Not in a list', (x) => [`Show the names of ${x.ents} whose ${x.cat} is neither ${x.c} nor ${x.c2}.`, `SELECT name FROM ${x.E} WHERE ${x.cat} NOT IN ('${x.c}', '${x.c2}')`, 'NOT IN removes every value in the list.', 'E']],
    ['Outside a range', (x) => [`Show the names of ${x.ents} whose ${x.n2} is below ${x.lo} or above ${x.hi}.`, `SELECT name FROM ${x.E} WHERE ${x.n2} NOT BETWEEN ${x.lo} AND ${x.hi}`, 'NOT BETWEEN keeps rows outside both ends.', 'E']],
    ['Does not start with', (x) => [`Show the names of ${x.ents} whose name does not start with ${x.L}.`, `SELECT name FROM ${x.E} WHERE name NOT LIKE '${x.L}%'`, 'NOT LIKE turns the pattern around.', 'E']],
    ['Not in a list, and number', (x) => [`Show the names of ${x.ents} with ${x.n1} above ${x.a0} whose ${x.cat} is neither ${x.c} nor ${x.c2}.`, `SELECT name FROM ${x.E} WHERE ${x.cat} NOT IN ('${x.c}', '${x.c2}') AND ${x.n1} > ${x.a0}`, 'Join NOT IN to another test with AND.', 'E']],
    ['Outside a range, and text', (x) => [`Show the names of ${x.ents} whose ${x.cat} is not ${x.c} and whose ${x.n2} is below ${x.lo} or above ${x.hi}.`, `SELECT name FROM ${x.E} WHERE ${x.cat} <> '${x.c}' AND ${x.n2} NOT BETWEEN ${x.lo} AND ${x.hi}`, 'NOT BETWEEN saves you from writing brackets.', 'E']],
  ]),
  W('Sorting', 'ORDER BY sorts the result. It goes from low to high, or A to Z. Add DESC to turn it around.', 'SELECT name FROM players SORT BY runs', 'SELECT name FROM players ORDER BY runs', 'The words are ORDER BY.', [
    ['Lowest first', (x) => [`Show the names of all ${x.ents}, lowest ${x.n2} first.`, `SELECT name FROM ${x.E} ORDER BY ${x.n2}`, 'ORDER BY goes at the end.', 'E', o(x.n2)]],
    ['Highest first', (x) => [`Show the names of all ${x.ents}, highest ${x.n2} first.`, `SELECT name FROM ${x.E} ORDER BY ${x.n2} DESC`, 'DESC sorts from high to low.', 'E', o(x.n2)]],
    ['A to Z', (x) => [`Show the name and ${x.colC} of all ${x.ents}, sorted by name from A to Z.`, `SELECT name, ${x.colC} FROM ${x.E} ORDER BY name`, 'Text sorts from A to Z.', 'E', o('name')]],
    ['Z to A', (x) => [`Show the name and ${x.colC} of all ${x.ents}, sorted by name from Z to A.`, `SELECT name, ${x.colC} FROM ${x.E} ORDER BY name DESC`, 'DESC works on text too.', 'E', o('name')]],
    ['Filter then sort', (x) => [`Show the names of ${x.ents} with ${x.n1} above ${x.a0}, highest ${x.n2} first.`, `SELECT name FROM ${x.E} WHERE ${x.n1} > ${x.a0} ORDER BY ${x.n2} DESC`, 'WHERE comes before ORDER BY.', 'E', o(x.n2)]],
  ]),
  W('Sort by two columns', 'When rows tie on the first column, SQL uses the second column to decide.', 'ORDER BY role AND name', 'ORDER BY role, name', 'Separate the columns with a comma, not AND.', [
    ['Two columns', (x) => [`Show the ${x.cat} and name of all ${x.ents}. Sort by ${x.cat}, then by name, both from A to Z.`, `SELECT ${x.cat}, name FROM ${x.E} ORDER BY ${x.cat}, name`, 'The second column decides ties.', 'E', o('name')]],
    ['Second one downwards', (x) => [`Show the ${x.cat}, name and ${x.n2} of all ${x.ents}. Sort by ${x.cat} from A to Z, then by highest ${x.n2} first.`, `SELECT ${x.cat}, name, ${x.n2} FROM ${x.E} ORDER BY ${x.cat}, ${x.n2} DESC`, 'DESC belongs only to the column before it.', 'E', o(x.n2)]],
    ['First one downwards', (x) => [`Show the ${x.cat} and name of all ${x.ents}. Sort by ${x.cat} from Z to A, then by name from A to Z.`, `SELECT ${x.cat}, name FROM ${x.E} ORDER BY ${x.cat} DESC, name`, 'Put DESC right after the first column.', 'E', o('name')]],
    ['Number then name', (x) => [`Show the name and ${x.fk} of all ${x.ents}. Sort by highest ${x.fk} first, then by name from A to Z.`, `SELECT name, ${x.fk} FROM ${x.E} ORDER BY ${x.fk} DESC, name`, 'Many rows share the same first value.', 'E', o('name')]],
    ['Sort by a calculation', (x) => [`Show the names of all ${x.ents}, shortest name first. Sort names of the same length from A to Z.`, `SELECT name FROM ${x.E} ORDER BY LENGTH(name), name`, 'ORDER BY can use a function.', 'E', o('name')]],
  ]),
  W('LIMIT', 'LIMIT keeps only the first rows. Sort first, then LIMIT gives you the top or the bottom.', 'SELECT name FROM players LIMIT 3 ORDER BY runs', 'SELECT name FROM players ORDER BY runs LIMIT 3', 'LIMIT is always the last part.', [
    ['Top rows', (x) => [`Show the names of the ${x.k3} ${x.ents} with the highest ${x.n2}, highest first.`, `SELECT name FROM ${x.E} ORDER BY ${x.n2} DESC LIMIT ${x.k3}`, 'Sort from high to low, then LIMIT.', 'E', o(x.n2)]],
    ['The lowest one', (x) => [`Show the name and ${x.n2} of the ${x.ent} with the lowest ${x.n2}.`, `SELECT name, ${x.n2} FROM ${x.E} ORDER BY ${x.n2} LIMIT 1`, 'Sort low to high and keep one row.', 'E', o(x.n2)]],
    ['First by name', (x) => [`Show the first ${x.k3} ${x.ent} names from A to Z.`, `SELECT name FROM ${x.E} ORDER BY name LIMIT ${x.k3}`, 'Sort by name, then LIMIT.', 'E', o('name')]],
    ['Top after a filter', (x) => [`Among ${x.ents} whose ${x.cat} is not ${x.c}, show the names of the 2 with the lowest ${x.n2}, lowest first.`, `SELECT name FROM ${x.E} WHERE ${x.cat} <> '${x.c}' ORDER BY ${x.n2} LIMIT 2`, 'Filter, sort, then limit.', 'E', o(x.n2)]],
    ['Top of another table', (x) => [`From ${x.V}, show the id and ${x.amt} of the ${x.k3} rows with the highest ${x.amt}, highest first.`, `SELECT id, ${x.amt} FROM ${x.V} ORDER BY ${x.amt} DESC LIMIT ${x.k3}`, 'The same idea works on any table.', 'V', { ord: true, tieSql: `SELECT ${x.amt} FROM ${x.V}` }]],
  ]),
  W('OFFSET', 'OFFSET skips rows before LIMIT starts counting. LIMIT 1 OFFSET 1 gives the second row.', 'LIMIT 1 OFFSET 2 for the second row', 'LIMIT 1 OFFSET 1 for the second row', 'OFFSET is how many rows to skip, so the second row skips 1.', [
    ['Second highest', (x) => [`Show the name of the ${x.ent} with the second highest ${x.n2}.`, `SELECT name FROM ${x.E} ORDER BY ${x.n2} DESC LIMIT 1 OFFSET 1`, 'Skip one row, then keep one.', 'E', o(x.n2)]],
    ['Third lowest', (x) => [`Show the name of the ${x.ent} with the third lowest ${x.n2}.`, `SELECT name FROM ${x.E} ORDER BY ${x.n2} LIMIT 1 OFFSET 2`, 'Skip two rows.', 'E', o(x.n2)]],
    ['Middle rows', (x) => [`Sort all ${x.ents} by highest ${x.n2} first. Show the name and ${x.n2} of numbers 4 to 6 in that list.`, `SELECT name, ${x.n2} FROM ${x.E} ORDER BY ${x.n2} DESC LIMIT 3 OFFSET 3`, 'Skip 3 rows, then keep 3.', 'E', o(x.n2)]],
    ['A page of names', (x) => [`Sort all ${x.ents} by name from A to Z. Show the names of numbers 3 and 4 in that list.`, `SELECT name FROM ${x.E} ORDER BY name LIMIT 2 OFFSET 2`, 'This is how apps make pages.', 'E', o('name')]],
    ['Second after a filter', (x) => [`Among ${x.ents} with ${x.n1} above ${x.a0}, show the name of the one with the second highest ${x.n2}.`, `SELECT name FROM ${x.E} WHERE ${x.n1} > ${x.a0} ORDER BY ${x.n2} DESC LIMIT 1 OFFSET 1`, 'Filter before you sort and skip.', 'E', o(x.n2)]],
  ]),
  // ---------- Platinum
  W('COUNT', 'COUNT(*) counts rows and gives one number. COUNT(DISTINCT column) counts different values.', 'SELECT COUNT name FROM players', 'SELECT COUNT(*) FROM players', 'COUNT needs brackets.', [
    ['Count rows', (x) => [`How many rows are in the ${x.any.name} table?`, `SELECT COUNT(*) FROM ${x.any.name}`, 'COUNT(*) counts every row.', x.any.key]],
    ['Count after a filter', (x) => [`How many ${x.ents} have ${x.n2} above ${x.b}?`, `SELECT COUNT(*) FROM ${x.E} WHERE ${x.n2} > ${x.b}`, 'WHERE runs first, then COUNT.', 'E']],
    ['Count a text value', (x) => [`How many ${x.ents} have a ${x.cat} other than ${x.c}?`, `SELECT COUNT(*) FROM ${x.E} WHERE ${x.cat} <> '${x.c}'`, 'Filter with <>, then count.', 'E']],
    ['Count different values', (x) => [`How many different values of ${x.fk} are in the ${x.E} table?`, `SELECT COUNT(DISTINCT ${x.fk}) FROM ${x.E}`, 'DISTINCT goes inside the brackets.', 'E']],
    ['Count different after a filter', (x) => [`From ${x.V} rows with ${x.amt} above ${x.m}, how many different values of ${x.vfk} are there?`, `SELECT COUNT(DISTINCT ${x.vfk}) FROM ${x.V} WHERE ${x.amt} > ${x.m}`, 'Use WHERE and COUNT(DISTINCT ...) together.', 'V']],
  ]),
  W('SUM and AVG', 'SUM adds up a column. AVG gives the average.', 'SELECT SUM(name) FROM players', 'SELECT SUM(runs) FROM players', 'SUM and AVG need a number column.', [
    ['Total', (x) => [`What is the total ${x.n2} of all ${x.ents}?`, `SELECT SUM(${x.n2}) FROM ${x.E}`, 'Put the column inside SUM.', 'E']],
    ['Average', (x) => [`What is the average ${x.n2} of all ${x.ents}? Do not round it.`, `SELECT AVG(${x.n2}) FROM ${x.E}`, 'Use AVG.', 'E']],
    ['Total after a filter', (x) => [`What is the total ${x.n2} of ${x.ents} whose ${x.cat} is ${x.c}?`, `SELECT SUM(${x.n2}) FROM ${x.E} WHERE ${x.cat} = '${x.c}'`, 'WHERE runs before SUM.', 'E']],
    ['Average after a filter', (x) => [`What is the average ${x.n2} of ${x.ents} with ${x.n1} above ${x.a}? Do not round it.`, `SELECT AVG(${x.n2}) FROM ${x.E} WHERE ${x.n1} > ${x.a}`, 'Filter first, then average.', 'E']],
    ['Total for one id', (x) => [`From ${x.V}, what is the total ${x.amt} for ${x.vfk} ${x.vid}?`, `SELECT SUM(${x.amt}) FROM ${x.V} WHERE ${x.vfk} = ${x.vid}`, `Filter by ${x.vfk}. Numbers need no quotes.`, 'V']],
  ]),
  W('MIN and MAX', 'MIN finds the lowest value and MAX finds the highest.', 'SELECT name, MAX(runs) FROM players', 'SELECT MAX(runs) FROM players', 'A plain column next to MAX does not give the right name in most databases.', [
    ['Highest', (x) => [`What is the highest ${x.n2}?`, `SELECT MAX(${x.n2}) FROM ${x.E}`, 'Use MAX.', 'E']],
    ['Both ends', (x) => [`Show the lowest and the highest ${x.n2}, in that order.`, `SELECT MIN(${x.n2}), MAX(${x.n2}) FROM ${x.E}`, 'One SELECT can hold both.', 'E']],
    ['Difference', (x) => [`What is the difference between the highest and the lowest ${x.n2}?`, `SELECT MAX(${x.n2}) - MIN(${x.n2}) FROM ${x.E}`, 'Subtract one from the other.', 'E']],
    ['Highest after a filter', (x) => [`What is the highest ${x.n2} among ${x.ents} whose ${x.cat} is not ${x.c}?`, `SELECT MAX(${x.n2}) FROM ${x.E} WHERE ${x.cat} <> '${x.c}'`, 'WHERE runs before MAX.', 'E']],
    ['A full summary', (x) => [`For ${x.ents} with ${x.n1} above ${x.a0}, show the count, the lowest ${x.n2} and the highest ${x.n2}.`, `SELECT COUNT(*), MIN(${x.n2}), MAX(${x.n2}) FROM ${x.E} WHERE ${x.n1} > ${x.a0}`, 'Separate the three with commas.', 'E']],
  ]),
  W('GROUP BY: counting', 'GROUP BY puts rows with the same value together and gives one row for each group.', 'SELECT role, COUNT(*) FROM players', 'SELECT role, COUNT(*) FROM players GROUP BY role', 'Without GROUP BY, all rows are counted as one group.', [
    ['Count each group', (x) => [`Show each ${x.cat} and how many ${x.ents} it has.`, `SELECT ${x.cat}, COUNT(*) FROM ${x.E} GROUP BY ${x.cat}`, `One row for each ${x.cat}.`, 'E']],
    ['Count by id', (x) => [`Show each ${x.fk} in the ${x.E} table and how many ${x.ents} have it.`, `SELECT ${x.fk}, COUNT(*) FROM ${x.E} GROUP BY ${x.fk}`, `Group by ${x.fk}.`, 'E']],
    ['Count in another table', (x) => [`From ${x.V}, show each ${x.vfk} and its number of rows.`, `SELECT ${x.vfk}, COUNT(*) FROM ${x.V} GROUP BY ${x.vfk}`, `Group ${x.V} by ${x.vfk}.`, 'V']],
    ['Group by two columns', (x) => [`Show each pair of ${x.fk} and ${x.cat} with the number of ${x.ents} in it.`, `SELECT ${x.fk}, ${x.cat}, COUNT(*) FROM ${x.E} GROUP BY ${x.fk}, ${x.cat}`, 'List both columns after GROUP BY.', 'E']],
    ['Different values in a group', (x) => [`Show each ${x.cat} and how many different values of ${x.fk} it has.`, `SELECT ${x.cat}, COUNT(DISTINCT ${x.fk}) FROM ${x.E} GROUP BY ${x.cat}`, 'COUNT(DISTINCT ...) works inside groups.', 'E']],
  ]),
  W('GROUP BY: totals', 'SUM, AVG, MIN and MAX also work on each group.', 'SELECT role, name, SUM(runs) FROM players GROUP BY role', 'SELECT role, SUM(runs) FROM players GROUP BY role', 'Every plain column in SELECT must also be in GROUP BY.', [
    ['Total of each group', (x) => [`Show each ${x.cat} and the total ${x.n2} of its ${x.ents}.`, `SELECT ${x.cat}, SUM(${x.n2}) FROM ${x.E} GROUP BY ${x.cat}`, 'SUM adds up each group.', 'E']],
    ['Average of each group', (x) => [`Show each ${x.cat} and its average ${x.n2}. Do not round.`, `SELECT ${x.cat}, AVG(${x.n2}) FROM ${x.E} GROUP BY ${x.cat}`, 'AVG works on each group.', 'E']],
    ['Highest in each group', (x) => [`Show each ${x.fk} and the highest ${x.n2} of its ${x.ents}.`, `SELECT ${x.fk}, MAX(${x.n2}) FROM ${x.E} GROUP BY ${x.fk}`, 'MAX works on each group.', 'E']],
    ['Two totals', (x) => [`Show each ${x.cat} with its lowest ${x.n2} and its average ${x.n2}. Do not round.`, `SELECT ${x.cat}, MIN(${x.n2}), AVG(${x.n2}) FROM ${x.E} GROUP BY ${x.cat}`, 'Use two functions in one SELECT.', 'E']],
    ['Count and total', (x) => [`From ${x.V}, show each ${x.vfk} with its number of rows and total ${x.amt}.`, `SELECT ${x.vfk}, COUNT(*), SUM(${x.amt}) FROM ${x.V} GROUP BY ${x.vfk}`, 'COUNT and SUM together.', 'V']],
  ]),
  // ---------- Emerald
  W('Filter before grouping', 'WHERE removes rows before they are grouped, so it comes before GROUP BY.', 'GROUP BY role WHERE runs > 50', 'WHERE runs > 50 GROUP BY role', 'WHERE always comes before GROUP BY.', [
    ['Filter then count', (x) => [`Count only ${x.ents} with ${x.n2} above ${x.lo}. Show each ${x.cat} and its count.`, `SELECT ${x.cat}, COUNT(*) FROM ${x.E} WHERE ${x.n2} > ${x.lo} GROUP BY ${x.cat}`, 'WHERE, then GROUP BY.', 'E']],
    ['Leave one out', (x) => [`Leave out ${x.ents} whose ${x.cat} is ${x.c}. Show each ${x.fk} and the total ${x.n2}.`, `SELECT ${x.fk}, SUM(${x.n2}) FROM ${x.E} WHERE ${x.cat} <> '${x.c}' GROUP BY ${x.fk}`, 'Remove rows with <> first.', 'E']],
    ['Filter events', (x) => [`From ${x.V}, use only rows with ${x.amt} above ${x.m}. Show each ${x.vfk} and its number of rows.`, `SELECT ${x.vfk}, COUNT(*) FROM ${x.V} WHERE ${x.amt} > ${x.m} GROUP BY ${x.vfk}`, 'Filter the rows, then group them.', 'V']],
    ['Range then average', (x) => [`Use only ${x.ents} with ${x.n2} from ${x.lo} to ${x.hi}, including both. Show each ${x.cat} and its average ${x.n2}. Do not round.`, `SELECT ${x.cat}, AVG(${x.n2}) FROM ${x.E} WHERE ${x.n2} BETWEEN ${x.lo} AND ${x.hi} GROUP BY ${x.cat}`, 'BETWEEN goes in WHERE.', 'E']],
    ['Two filters', (x) => [`Use only ${x.ents} with ${x.n1} above ${x.a0} and ${x.n2} above ${x.lo}. Show each ${x.cat}, its count and its highest ${x.n2}.`, `SELECT ${x.cat}, COUNT(*), MAX(${x.n2}) FROM ${x.E} WHERE ${x.n1} > ${x.a0} AND ${x.n2} > ${x.lo} GROUP BY ${x.cat}`, 'Both filters come before GROUP BY.', 'E']],
  ]),
  W('Sort groups', 'ORDER BY can sort groups by their total. It comes after GROUP BY.', 'ORDER BY SUM(runs) GROUP BY role', 'GROUP BY role ORDER BY SUM(runs)', 'GROUP BY comes before ORDER BY.', [
    ['Highest total first', (x) => [`Show each ${x.cat} and its total ${x.n2}, highest total first.`, `SELECT ${x.cat}, SUM(${x.n2}) FROM ${x.E} GROUP BY ${x.cat} ORDER BY SUM(${x.n2}) DESC`, 'You can use SUM inside ORDER BY.', 'E', o('#2')]],
    ['Groups from Z to A', (x) => [`Show each ${x.cat} and how many ${x.ents} it has, sorted by ${x.cat} from Z to A.`, `SELECT ${x.cat}, COUNT(*) FROM ${x.E} GROUP BY ${x.cat} ORDER BY ${x.cat} DESC`, 'Sort by the group column.', 'E', o('#1')]],
    ['The top group', (x) => [`Which ${x.cat} has the highest total ${x.n2}? Show only the ${x.cat}.`, `SELECT ${x.cat} FROM ${x.E} GROUP BY ${x.cat} ORDER BY SUM(${x.n2}) DESC LIMIT 1`, 'Group, sort, keep one.', 'E', { ord: true, tieSql: `SELECT SUM(${x.n2}) FROM ${x.E} GROUP BY ${x.cat}` }]],
    ['Top two ids', (x) => [`From ${x.V}, show the 2 values of ${x.vfk} with the highest total ${x.amt}, with that total, highest first.`, `SELECT ${x.vfk}, SUM(${x.amt}) FROM ${x.V} GROUP BY ${x.vfk} ORDER BY SUM(${x.amt}) DESC LIMIT 2`, 'LIMIT 2 at the end.', 'V', { ord: true, tieSql: `SELECT SUM(${x.amt}) FROM ${x.V} GROUP BY ${x.vfk}` }]],
    ['Filter, group and sort', (x) => [`For ${x.ents} with ${x.n1} above ${x.a0}, show each ${x.cat}, its count and its average ${x.n2}, highest average first. Do not round.`, `SELECT ${x.cat}, COUNT(*), AVG(${x.n2}) FROM ${x.E} WHERE ${x.n1} > ${x.a0} GROUP BY ${x.cat} ORDER BY AVG(${x.n2}) DESC`, 'WHERE, GROUP BY, ORDER BY.', 'E', o('#3')]],
  ]),
  W('HAVING: counts', 'HAVING filters groups after they are made. WHERE filters rows, HAVING filters groups.', 'GROUP BY role WHERE COUNT(*) > 1', 'GROUP BY role HAVING COUNT(*) > 1', 'WHERE cannot use COUNT. Use HAVING.', [
    ['More than one', (x) => [`Show each ${x.cat} that has more than 1 ${x.ent}.`, `SELECT ${x.cat} FROM ${x.E} GROUP BY ${x.cat} HAVING COUNT(*) > 1`, 'HAVING comes after GROUP BY.', 'E']],
    ['At least two', (x) => [`From ${x.V}, show each ${x.vfk} that appears 2 or more times, with its number of rows.`, `SELECT ${x.vfk}, COUNT(*) FROM ${x.V} GROUP BY ${x.vfk} HAVING COUNT(*) >= 2`, 'Use >= in HAVING.', 'V']],
    ['Exactly', (x) => [`Show each ${x.fk} with exactly ${x.kc} ${x.kc === 1 ? x.ent : x.ents} in the ${x.E} table.`, `SELECT ${x.fk} FROM ${x.E} GROUP BY ${x.fk} HAVING COUNT(*) = ${x.kc}`, 'Compare COUNT(*) with =.', 'E']],
    ['Different values', (x) => [`Show each ${x.cat} that has more than 1 different ${x.fk}.`, `SELECT ${x.cat} FROM ${x.E} GROUP BY ${x.cat} HAVING COUNT(DISTINCT ${x.fk}) > 1`, 'Use COUNT(DISTINCT ...) in HAVING.', 'E']],
    ['WHERE and HAVING', (x) => [`Count only ${x.ents} with ${x.n1} above ${x.a0}. Show each ${x.cat} that still has more than 1.`, `SELECT ${x.cat} FROM ${x.E} WHERE ${x.n1} > ${x.a0} GROUP BY ${x.cat} HAVING COUNT(*) > 1`, 'WHERE, GROUP BY, HAVING.', 'E']],
  ]),
  W('HAVING: totals', 'HAVING can use SUM, AVG, MIN and MAX to pick groups.', 'HAVING runs > 500', 'HAVING SUM(runs) > 500', 'HAVING checks the group, so use a function.', [
    ['Total above', (x) => [`Show each ${x.cat} and its total ${x.n2}, only where the total is above ${x.sb}.`, `SELECT ${x.cat}, SUM(${x.n2}) FROM ${x.E} GROUP BY ${x.cat} HAVING SUM(${x.n2}) > ${x.sb}`, 'Put SUM inside HAVING.', 'E']],
    ['Average above', (x) => [`Show each ${x.cat} and its average ${x.n2}, only where the average is above ${x.mid}. Do not round.`, `SELECT ${x.cat}, AVG(${x.n2}) FROM ${x.E} GROUP BY ${x.cat} HAVING AVG(${x.n2}) > ${x.mid}`, 'Put AVG inside HAVING.', 'E']],
    ['Highest at least', (x) => [`Show each ${x.cat} whose highest ${x.n2} is ${x.b} or more.`, `SELECT ${x.cat} FROM ${x.E} GROUP BY ${x.cat} HAVING MAX(${x.n2}) >= ${x.b}`, 'Use MAX in HAVING.', 'E']],
    ['Two group tests', (x) => [`Show each ${x.cat} that has more than 1 ${x.ent} and an average ${x.n2} above ${x.mid}.`, `SELECT ${x.cat} FROM ${x.E} GROUP BY ${x.cat} HAVING COUNT(*) > 1 AND AVG(${x.n2}) > ${x.mid}`, 'Join two group tests with AND.', 'E']],
    ['Everything together', (x) => [`From ${x.V}, use only rows with ${x.amt} above ${x.m}. Show each ${x.vfk} and its total ${x.amt}, only where that total is above ${x.sm}, highest total first.`, `SELECT ${x.vfk}, SUM(${x.amt}) FROM ${x.V} WHERE ${x.amt} > ${x.m} GROUP BY ${x.vfk} HAVING SUM(${x.amt}) > ${x.sm} ORDER BY SUM(${x.amt}) DESC`, 'WHERE, GROUP BY, HAVING, ORDER BY.', 'V', o('#2')]],
  ]),
  W('CASE', 'CASE chooses a value for each row, like if and else. It always finishes with END.', "CASE WHEN runs > 50 THEN 'High' ELSE 'Low'", "CASE WHEN runs > 50 THEN 'High' ELSE 'Low' END", 'END is missing.', [
    ['High or Low', (x) => [`Show each ${x.ent}'s name, and High if ${x.ep} ${x.n2} is above ${x.b}, or Low if not.`, `SELECT name, CASE WHEN ${x.n2} > ${x.b} THEN 'High' ELSE 'Low' END FROM ${x.E}`, 'WHEN test THEN value ELSE value END.', 'E']],
    ['Yes or No', (x) => [`Show each ${x.ent}'s name, and Yes if ${x.ep} ${x.cat} is ${x.c}, or No if not.`, `SELECT name, CASE WHEN ${x.cat} = '${x.c}' THEN 'Yes' ELSE 'No' END FROM ${x.E}`, 'The test can use text.', 'E']],
    ['Three choices', (x) => [`Show each ${x.ent}'s name with a label: High if ${x.n2} is ${x.hi} or more, Medium if it is ${x.lo} or more, and Low for the rest.`, `SELECT name, CASE WHEN ${x.n2} >= ${x.hi} THEN 'High' WHEN ${x.n2} >= ${x.lo} THEN 'Medium' ELSE 'Low' END FROM ${x.E}`, 'The first true WHEN wins, so test the highest first.', 'E']],
    ['Label events', (x) => [`From ${x.V}, show each id, and Big if ${x.amt} is above ${x.m}, or Small if not.`, `SELECT id, CASE WHEN ${x.amt} > ${x.m} THEN 'Big' ELSE 'Small' END FROM ${x.V}`, 'CASE works on any table.', 'V']],
    ['Group by a label', (x) => [`Label ${x.ents} High if ${x.n2} is above ${x.b}, or Low if not. Show each label and how many ${x.ents} it has.`, `SELECT CASE WHEN ${x.n2} > ${x.b} THEN 'High' ELSE 'Low' END, COUNT(*) FROM ${x.E} GROUP BY 1`, 'GROUP BY 1 means the first column of SELECT.', 'E']],
  ]),
  // ---------- Ruby
  W('JOIN', 'JOIN puts two tables side by side. ON says which columns must match. Short names like e and d save typing.', 'FROM players e JOIN teams d', 'FROM players e JOIN teams d ON d.id = e.team_id', 'Without ON, every row is matched with every other row.', [
    ['Two names', (x) => [`Show each ${x.ent}'s name with the name of ${x.ep} ${x.dim}.`, `SELECT e.name, d.name FROM ${x.E} e JOIN ${x.D} d ON d.id = e.${x.fk}`, `Match ${x.fk} with the id of ${x.D}.`, 'ED']],
    ['A detail from the other table', (x) => [`Show each ${x.ent}'s name with the ${x.attr} of ${x.ep} ${x.dim}.`, `SELECT e.name, d.${x.attr} FROM ${x.E} e JOIN ${x.D} d ON d.id = e.${x.fk}`, `The ${x.attr} is in ${x.D}.`, 'ED']],
    ['Names for events', (x) => [`Show the ${x.ent} name and ${x.amt} for every row of ${x.V}.`, `SELECT e.name, v.${x.amt} FROM ${x.V} v JOIN ${x.E} e ON e.id = v.${x.vfk}`, `Match ${x.vfk} with the id of ${x.E}.`, 'EV']],
    ['Three columns', (x) => [`Show each ${x.ent}'s name, ${x.n2} and the name of ${x.ep} ${x.dim}.`, `SELECT e.name, e.${x.n2}, d.name FROM ${x.E} e JOIN ${x.D} d ON d.id = e.${x.fk}`, 'Pick columns from both tables.', 'ED']],
    ['Dates for names', (x) => [`Show the ${x.ent} name, ${x.day} and ${x.amt} for every row of ${x.V}.`, `SELECT e.name, v.${x.day}, v.${x.amt} FROM ${x.V} v JOIN ${x.E} e ON e.id = v.${x.vfk}`, 'Take the name from one table and the rest from the other.', 'EV']],
  ]),
  W('JOIN and filter', 'After a JOIN, WHERE can test columns from either table.', "WHERE name = 'Lions'", "WHERE d.name = 'Lions'", 'Both tables have a name column, so say which one.', [
    ['Filter by the other table', (x) => [`Show the names of ${x.ents} whose ${x.dim} is ${x.d}.`, `SELECT e.name FROM ${x.E} e JOIN ${x.D} d ON d.id = e.${x.fk} WHERE d.name = '${x.d}'`, 'Join, then filter by d.name.', 'ED']],
    ['Filter by number', (x) => [`For ${x.ents} with ${x.n2} above ${x.b}, show the ${x.ent} name and the ${x.dim} name.`, `SELECT e.name, d.name FROM ${x.E} e JOIN ${x.D} d ON d.id = e.${x.fk} WHERE e.${x.n2} > ${x.b}`, 'WHERE goes after ON.', 'ED']],
    ['Filter by place', (x) => [`Show the names of ${x.ents} whose ${x.dim} is in ${x.city}.`, `SELECT e.name FROM ${x.E} e JOIN ${x.D} d ON d.id = e.${x.fk} WHERE d.${x.attr} = '${x.city}'`, `Test the ${x.attr} column.`, 'ED']],
    ['Join and sort', (x) => [`Show each ${x.ent}'s name and ${x.dim} name, highest ${x.n2} first.`, `SELECT e.name, d.name FROM ${x.E} e JOIN ${x.D} d ON d.id = e.${x.fk} ORDER BY e.${x.n2} DESC`, 'ORDER BY goes last.', 'ED', { ord: true, tieSql: `SELECT ${x.n2} FROM ${x.E}` }]],
    ['Filter events', (x) => [`Show the ${x.ent} name and ${x.amt} for rows of ${x.V} with ${x.amt} above ${x.m}, where the ${x.cat} is not ${x.c}.`, `SELECT e.name, v.${x.amt} FROM ${x.V} v JOIN ${x.E} e ON e.id = v.${x.vfk} WHERE v.${x.amt} > ${x.m} AND e.${x.cat} <> '${x.c}'`, 'One test for each table.', 'EV']],
  ]),
  W('JOIN and GROUP BY', 'Join first, then group. Now you can show totals next to real names instead of ids.', 'SELECT d.name, COUNT(*) ... GROUP BY e.name', 'SELECT d.name, COUNT(*) ... GROUP BY d.name', 'Group by the same column that you show.', [
    ['Count for each parent', (x) => [`Show each ${x.dim} name and how many ${x.ents} ${x.dh}. Skip any ${x.dim} with none.`, `SELECT d.name, COUNT(*) FROM ${x.D} d JOIN ${x.E} e ON e.${x.fk} = d.id GROUP BY d.name`, 'JOIN, then GROUP BY.', 'ED']],
    ['Total for each name', (x) => [`Show each ${x.ent} name and total ${x.amt}. Skip any ${x.ent} with no rows in ${x.V}.`, `SELECT e.name, SUM(v.${x.amt}) FROM ${x.E} e JOIN ${x.V} v ON v.${x.vfk} = e.id GROUP BY e.name`, `Add up ${x.amt} for each name.`, 'EV']],
    ['Average for each parent', (x) => [`Show each ${x.dim} name and the average ${x.n2} of ${x.dp} ${x.ents}. Skip any ${x.dim} with none. Do not round.`, `SELECT d.name, AVG(e.${x.n2}) FROM ${x.D} d JOIN ${x.E} e ON e.${x.fk} = d.id GROUP BY d.name`, 'AVG on the joined rows.', 'ED']],
    ['Group by place', (x) => [`Show each ${x.attr} and the number of ${x.ents} whose ${x.dim} is there. Skip any ${x.attr} with none.`, `SELECT d.${x.attr}, COUNT(*) FROM ${x.D} d JOIN ${x.E} e ON e.${x.fk} = d.id GROUP BY d.${x.attr}`, `Group by ${x.attr}, not by name.`, 'ED']],
    ['Highest for each name', (x) => [`Show each ${x.ent} name, number of rows in ${x.V} and highest ${x.amt}. Skip any ${x.ent} with no rows.`, `SELECT e.name, COUNT(*), MAX(v.${x.amt}) FROM ${x.E} e JOIN ${x.V} v ON v.${x.vfk} = e.id GROUP BY e.name`, 'Use COUNT and MAX together.', 'EV']],
  ]),
  W('Three tables', 'You can use JOIN twice. Each JOIN needs its own ON.', 'JOIN players e JOIN teams d ON ...', 'JOIN players e ON ... JOIN teams d ON ...', 'Write ON straight after each JOIN.', [
    ['Join all three', (x) => [`For every row of ${x.V}, show the ${x.dim} name, the ${x.ent} name and the ${x.amt}.`, `SELECT d.name, e.name, v.${x.amt} FROM ${x.V} v JOIN ${x.E} e ON e.id = v.${x.vfk} JOIN ${x.D} d ON d.id = e.${x.fk}`, `Go from ${x.V} to ${x.E} to ${x.D}.`, 'EDV']],
    ['Filter by the far table', (x) => [`Show the ${x.ent} name and ${x.amt} for rows of ${x.V} where the ${x.dim} is not ${x.d}.`, `SELECT e.name, v.${x.amt} FROM ${x.V} v JOIN ${x.E} e ON e.id = v.${x.vfk} JOIN ${x.D} d ON d.id = e.${x.fk} WHERE d.name <> '${x.d}'`, `Join ${x.D} so you can test its name.`, 'EDV']],
    ['Filter by amount', (x) => [`For rows of ${x.V} with ${x.amt} above ${x.m}, show the ${x.dim} name and the ${x.amt}.`, `SELECT d.name, v.${x.amt} FROM ${x.V} v JOIN ${x.E} e ON e.id = v.${x.vfk} JOIN ${x.D} d ON d.id = e.${x.fk} WHERE v.${x.amt} > ${x.m}`, `You still need ${x.E} in the middle.`, 'EDV']],
    ['Total for the far table', (x) => [`Show each ${x.dim} name and the total ${x.amt} of ${x.dp} ${x.ents}. Skip any ${x.dim} with none.`, `SELECT d.name, SUM(v.${x.amt}) FROM ${x.D} d JOIN ${x.E} e ON e.${x.fk} = d.id JOIN ${x.V} v ON v.${x.vfk} = e.id GROUP BY d.name`, 'Join all three, then group.', 'EDV']],
    ['Total and sort', (x) => [`Show each ${x.dim} name and the total ${x.amt} of ${x.dp} ${x.ents}, highest total first. Skip any ${x.dim} with none.`, `SELECT d.name, SUM(v.${x.amt}) FROM ${x.D} d JOIN ${x.E} e ON e.${x.fk} = d.id JOIN ${x.V} v ON v.${x.vfk} = e.id GROUP BY d.name ORDER BY SUM(v.${x.amt}) DESC`, 'Sort by the total at the end.', 'EDV', o('#2')]],
  ]),
  W('JOIN and HAVING', 'Join, group, then keep only the groups you want with HAVING.', 'HAVING COUNT(*) > 1 GROUP BY d.name', 'GROUP BY d.name HAVING COUNT(*) > 1', 'HAVING comes after GROUP BY.', [
    ['Parents with many', (x) => [`Show the name of each ${x.dim} with more than ${x.kc} ${x.kc === 1 ? x.ent : x.ents}.`, `SELECT d.name FROM ${x.D} d JOIN ${x.E} e ON e.${x.fk} = d.id GROUP BY d.name HAVING COUNT(*) > ${x.kc}`, 'Count the joined rows.', 'ED']],
    ['Names with a high total', (x) => [`Show the ${x.ent} name and total ${x.amt} for ${x.ents} whose total ${x.amt} is above ${x.sm}.`, `SELECT e.name, SUM(v.${x.amt}) FROM ${x.E} e JOIN ${x.V} v ON v.${x.vfk} = e.id GROUP BY e.name HAVING SUM(v.${x.amt}) > ${x.sm}`, 'SUM in HAVING.', 'EV']],
    ['Parents with a high average', (x) => [`Show the name of each ${x.dim} whose ${x.ents} have an average ${x.n2} above ${x.mid}.`, `SELECT d.name FROM ${x.D} d JOIN ${x.E} e ON e.${x.fk} = d.id GROUP BY d.name HAVING AVG(e.${x.n2}) > ${x.mid}`, 'AVG in HAVING.', 'ED']],
    ['At least two rows', (x) => [`Show the names of ${x.ents} with 2 or more rows in ${x.V}.`, `SELECT e.name FROM ${x.E} e JOIN ${x.V} v ON v.${x.vfk} = e.id GROUP BY e.name HAVING COUNT(*) >= 2`, 'Group by name, then test the count.', 'EV']],
    ['Filter rows and groups', (x) => [`Use only rows of ${x.V} with ${x.amt} above ${x.m}. Show the ${x.ent} name and total ${x.amt} where that total is above ${x.sm}, highest total first.`, `SELECT e.name, SUM(v.${x.amt}) FROM ${x.E} e JOIN ${x.V} v ON v.${x.vfk} = e.id WHERE v.${x.amt} > ${x.m} GROUP BY e.name HAVING SUM(v.${x.amt}) > ${x.sm} ORDER BY SUM(v.${x.amt}) DESC`, 'JOIN, WHERE, GROUP BY, HAVING, ORDER BY.', 'EV', o('#2')]],
  ]),
  // ---------- Sapphire
  W('LEFT JOIN', 'JOIN drops rows that have no match. LEFT JOIN keeps every row of the first table and fills the gaps with NULL.', 'FROM innings v LEFT JOIN players e', 'FROM players e LEFT JOIN innings v', 'To keep every player, start from players.', [
    ['Keep every row', (x) => [`Show every ${x.ent} name with each ${x.amt} from ${x.V}. Keep ${x.ents} that have no rows there.`, `SELECT e.name, v.${x.amt} FROM ${x.E} e LEFT JOIN ${x.V} v ON v.${x.vfk} = e.id`, `Start from ${x.E}.`, 'EV']],
    ['Keep every parent', (x) => [`Show every ${x.dim} name with the names of ${x.dp} ${x.ents}. Keep any ${x.dim} with none.`, `SELECT d.name, e.name FROM ${x.D} d LEFT JOIN ${x.E} e ON e.${x.fk} = d.id`, `Start from ${x.D}.`, 'ED']],
    ['More details', (x) => [`Show every ${x.dim} name and ${x.attr} with the name and ${x.n2} of ${x.dp} ${x.ents}. Keep any ${x.dim} with none.`, `SELECT d.name, d.${x.attr}, e.name, e.${x.n2} FROM ${x.D} d LEFT JOIN ${x.E} e ON e.${x.fk} = d.id`, 'Choose columns from both tables.', 'ED']],
    ['Test inside ON', (x) => [`Show every ${x.ent} name with each ${x.amt} above ${x.m} from ${x.V}. Keep ${x.ents} that have none.`, `SELECT e.name, v.${x.amt} FROM ${x.E} e LEFT JOIN ${x.V} v ON v.${x.vfk} = e.id AND v.${x.amt} > ${x.m}`, 'Put the test in ON. In WHERE it would remove the empty rows.', 'EV']],
    ['Filter the first table', (x) => [`For ${x.ents} whose ${x.cat} is not ${x.c}, show the name with each ${x.amt} from ${x.V}. Keep ${x.ents} that have no rows there.`, `SELECT e.name, v.${x.amt} FROM ${x.E} e LEFT JOIN ${x.V} v ON v.${x.vfk} = e.id WHERE e.${x.cat} <> '${x.c}'`, 'A test on the first table can go in WHERE.', 'EV']],
  ]),
  W('Finding missing rows', 'After a LEFT JOIN, rows with no match have NULL. Test for it with IS NULL.', 'WHERE v.id = NULL', 'WHERE v.id IS NULL', 'NULL never equals anything, so = NULL finds nothing.', [
    ['No events', (x) => [`Show the names of ${x.ents} that have no rows in ${x.V}.`, `SELECT e.name FROM ${x.E} e LEFT JOIN ${x.V} v ON v.${x.vfk} = e.id WHERE v.id IS NULL`, 'LEFT JOIN, then IS NULL.', 'EV']],
    ['Empty parents', (x) => [`Show the name of any ${x.dim} with no ${x.ents}.`, `SELECT d.name FROM ${x.D} d LEFT JOIN ${x.E} e ON e.${x.fk} = d.id WHERE e.id IS NULL`, `Start from ${x.D}.`, 'ED']],
    ['Missing, with details', (x) => [`Show the name, ${x.cat} and ${x.n2} of ${x.ents} that have no rows in ${x.V}.`, `SELECT e.name, e.${x.cat}, e.${x.n2} FROM ${x.E} e LEFT JOIN ${x.V} v ON v.${x.vfk} = e.id WHERE v.id IS NULL`, 'Show columns from the first table.', 'EV']],
    ['No big events', (x) => [`Show the names of ${x.ents} that have no row in ${x.V} with ${x.amt} above ${x.m}. Include ${x.ents} with no rows at all.`, `SELECT e.name FROM ${x.E} e LEFT JOIN ${x.V} v ON v.${x.vfk} = e.id AND v.${x.amt} > ${x.m} WHERE v.id IS NULL`, 'Put the amount test in ON.', 'EV']],
    ['Parents without a kind', (x) => [`Show the name of each ${x.dim} that has no ${x.ent} with ${x.n2} above ${x.b}. Include any ${x.dim} with no ${x.ents}.`, `SELECT d.name FROM ${x.D} d LEFT JOIN ${x.E} e ON e.${x.fk} = d.id AND e.${x.n2} > ${x.b} WHERE e.id IS NULL`, 'Test in ON, then IS NULL.', 'ED']],
  ]),
  W('Counting with zeros', 'COUNT(e.id) skips NULL, so it gives 0 for empty groups. COALESCE swaps NULL for another value.', 'COUNT(*) after a LEFT JOIN', 'COUNT(e.id) after a LEFT JOIN', 'COUNT(*) counts the empty row as 1.', [
    ['Count with zero', (x) => [`Show every ${x.dim} name and how many ${x.ents} ${x.dh}, with 0 for none.`, `SELECT d.name, COUNT(e.id) FROM ${x.D} d LEFT JOIN ${x.E} e ON e.${x.fk} = d.id GROUP BY d.name`, 'Count a column from the second table.', 'ED']],
    ['Rows with zero', (x) => [`Show every ${x.ent} name and the number of rows ${x.eh} in ${x.V}, with 0 for none.`, `SELECT e.name, COUNT(v.id) FROM ${x.E} e LEFT JOIN ${x.V} v ON v.${x.vfk} = e.id GROUP BY e.name`, 'COUNT(v.id), not COUNT(*).', 'EV']],
    ['Total with zero', (x) => [`Show every ${x.ent} name and total ${x.amt}, with 0 for none.`, `SELECT e.name, COALESCE(SUM(v.${x.amt}), 0) FROM ${x.E} e LEFT JOIN ${x.V} v ON v.${x.vfk} = e.id GROUP BY e.name`, 'COALESCE(value, 0) turns NULL into 0.', 'EV']],
    ['Fewer than two', (x) => [`Show the names of ${x.ents} with fewer than 2 rows in ${x.V}. Include those with none.`, `SELECT e.name FROM ${x.E} e LEFT JOIN ${x.V} v ON v.${x.vfk} = e.id GROUP BY e.name HAVING COUNT(v.id) < 2`, 'LEFT JOIN, GROUP BY, HAVING.', 'EV']],
    ['Count some rows', (x) => [`Show every ${x.ent} name and how many rows ${x.eh} in ${x.V} with ${x.amt} above ${x.m}, with 0 for none.`, `SELECT e.name, COUNT(v.id) FROM ${x.E} e LEFT JOIN ${x.V} v ON v.${x.vfk} = e.id AND v.${x.amt} > ${x.m} GROUP BY e.name`, 'The extra test goes in ON.', 'EV']],
  ]),
  W('Self join', 'A table can join itself. Give it two short names and treat them as two tables.', 'ON a.role = b.role', 'ON a.role = b.role AND a.id < b.id', 'Without a.id < b.id, each row also pairs with itself.', [
    ['Pairs', (x) => [`Show every pair of ${x.ents} with the same ${x.cat}. In each pair, show the name with the smaller id first.`, `SELECT a.name, b.name FROM ${x.E} a JOIN ${x.E} b ON a.${x.cat} = b.${x.cat} AND a.id < b.id`, 'Use a.id < b.id to get each pair once.', 'E', { cols: true }]],
    ['Pairs with the same parent', (x) => [`Show every pair of ${x.ents} with the same ${x.fk}. In each pair, show the name with the smaller id first.`, `SELECT a.name, b.name FROM ${x.E} a JOIN ${x.E} b ON a.${x.fk} = b.${x.fk} AND a.id < b.id`, `Match ${x.fk} in both copies.`, 'E', { cols: true }]],
    ['Higher than one row', (x) => [`Show the names of ${x.ents} with a higher ${x.n2} than ${x.e0.name}. Use a self join.`, `SELECT b.name FROM ${x.E} a JOIN ${x.E} b ON b.${x.n2} > a.${x.n2} WHERE a.name = '${x.e0.name}'`, `One copy is ${x.e0.name}, the other is everyone else.`, 'E']],
    ['Same group as one row', (x) => [`Show the names of the other ${x.ents} with the same ${x.cat} as ${x.e0.name}. Use a self join.`, `SELECT b.name FROM ${x.E} a JOIN ${x.E} b ON b.${x.cat} = a.${x.cat} AND b.id <> a.id WHERE a.name = '${x.e0.name}'`, 'Remove the row itself with <>.', 'E']],
    ['Pairs with a difference', (x) => [`For each pair of ${x.ents} with the same ${x.cat}, show the name with the higher ${x.n2} first, then the other name, then the difference in ${x.n2}.`, `SELECT a.name, b.name, a.${x.n2} - b.${x.n2} FROM ${x.E} a JOIN ${x.E} b ON a.${x.cat} = b.${x.cat} AND a.${x.n2} > b.${x.n2}`, 'The > test puts the higher one first.', 'E', { cols: true }]],
  ]),
  W('Dates', "Dates look like '2026-01-31', so they compare and sort correctly as text. SUBSTR(day, 1, 7) gives the month.", 'WHERE played_on > 2026-01-31', "WHERE played_on > '2026-01-31'", 'Without quotes, SQL does maths: 2026 minus 1 minus 31.', [
    ['After a date', (x) => [`From ${x.V}, show the id and ${x.day} of rows after ${x.dt}.`, `SELECT id, ${x.day} FROM ${x.V} WHERE ${x.day} > '${x.dt}'`, 'Put the date in quotes.', 'V']],
    ['Between dates', (x) => [`From ${x.V}, show the id and ${x.amt} of rows from ${x.dt} to ${x.dt2}, including both.`, `SELECT id, ${x.amt} FROM ${x.V} WHERE ${x.day} BETWEEN '${x.dt}' AND '${x.dt2}'`, 'BETWEEN works on dates.', 'V']],
    ['One month', (x) => [`From ${x.V}, what is the total ${x.amt} in ${x.monName} 2026?`, `SELECT SUM(${x.amt}) FROM ${x.V} WHERE ${x.day} LIKE '${x.mon}%'`, `Every date in that month starts with ${x.mon}.`, 'V']],
    ['Group by month', (x) => [`From ${x.V}, show each month (like ${x.mon}) with its number of rows and total ${x.amt}.`, `SELECT SUBSTR(${x.day}, 1, 7), COUNT(*), SUM(${x.amt}) FROM ${x.V} GROUP BY SUBSTR(${x.day}, 1, 7)`, 'Take the first 7 letters of the date and group by them.', 'V']],
    ['First and last date', (x) => [`Show each ${x.ent} name with the first and last ${x.day} from ${x.V}. Skip any ${x.ent} with no rows.`, `SELECT e.name, MIN(v.${x.day}), MAX(v.${x.day}) FROM ${x.E} e JOIN ${x.V} v ON v.${x.vfk} = e.id GROUP BY e.name`, 'MIN and MAX work on dates.', 'EV', { cols: true }]],
  ]),
  // ---------- Diamond
  W('Subqueries: one value', 'A query inside brackets runs first. If it gives one value, you can compare with it.', 'WHERE runs > AVG(runs)', 'WHERE runs > (SELECT AVG(runs) FROM players)', 'WHERE cannot use AVG directly. Work it out in a subquery.', [
    ['Above average', (x) => [`Show the names of ${x.ents} with ${x.n2} above the average.`, `SELECT name FROM ${x.E} WHERE ${x.n2} > ( SELECT AVG(${x.n2}) FROM ${x.E} )`, 'Find the average inside brackets.', 'E']],
    ['Equal to the highest', (x) => [`Show the name and ${x.n2} of the ${x.ent} with the highest ${x.n2}. Use a subquery.`, `SELECT name, ${x.n2} FROM ${x.E} WHERE ${x.n2} = ( SELECT MAX(${x.n2}) FROM ${x.E} )`, 'Compare with MAX from an inner query.', 'E']],
    ['Second highest value', (x) => [`What is the second highest ${x.n2}? Show only the number.`, `SELECT MAX(${x.n2}) FROM ${x.E} WHERE ${x.n2} < ( SELECT MAX(${x.n2}) FROM ${x.E} )`, 'The highest value below the highest value.', 'E']],
    ['Distance from the average', (x) => [`Show each ${x.ent}'s name and ${x.ep} ${x.n2} minus the average ${x.n2} of all ${x.ents}. Do not round.`, `SELECT name, ${x.n2} - ( SELECT AVG(${x.n2}) FROM ${x.E} ) FROM ${x.E}`, 'A subquery can go inside SELECT.', 'E']],
    ['Higher than one row', (x) => [`Show the names of ${x.ents} with a higher ${x.n2} than ${x.e0.name}. Use a subquery.`, `SELECT name FROM ${x.E} WHERE ${x.n2} > ( SELECT ${x.n2} FROM ${x.E} WHERE name = '${x.e0.name}' )`, `First find the ${x.n2} of ${x.e0.name}.`, 'E']],
  ]),
  W('Subqueries: a list', 'A subquery can give a list of values. Check it with IN or NOT IN.', 'WHERE id = (SELECT player_id FROM innings)', 'WHERE id IN (SELECT player_id FROM innings)', 'The subquery gives many rows, so use IN.', [
    ['In a list', (x) => [`Show the names of ${x.ents} that have at least one row in ${x.V} with ${x.amt} above ${x.m}. Show each name once.`, `SELECT name FROM ${x.E} WHERE id IN ( SELECT ${x.vfk} FROM ${x.V} WHERE ${x.amt} > ${x.m} )`, `The inner query gives a list of ${x.vfk}.`, 'EV']],
    ['Not in a list', (x) => [`Show the names of ${x.ents} that never appear in ${x.V}. Use a subquery.`, `SELECT name FROM ${x.E} WHERE id NOT IN ( SELECT ${x.vfk} FROM ${x.V} )`, 'Use NOT IN.', 'EV']],
    ['Parents of a kind', (x) => [`Show the name of each ${x.dim} that has at least one ${x.ent} whose ${x.cat} is ${x.c}. Use a subquery.`, `SELECT name FROM ${x.D} WHERE id IN ( SELECT ${x.fk} FROM ${x.E} WHERE ${x.cat} = '${x.c}' )`, `The inner query gives a list of ${x.fk}.`, 'ED']],
    ['By place', (x) => [`Show the names of ${x.ents} whose ${x.dim} is in ${x.city}. Use a subquery.`, `SELECT name FROM ${x.E} WHERE ${x.fk} IN ( SELECT id FROM ${x.D} WHERE ${x.attr} = '${x.city}' )`, 'You can do this without a JOIN.', 'ED']],
    ['A list from groups', (x) => [`Show the names of ${x.ents} with 2 or more rows in ${x.V}. Use a subquery.`, `SELECT name FROM ${x.E} WHERE id IN ( SELECT ${x.vfk} FROM ${x.V} GROUP BY ${x.vfk} HAVING COUNT(*) >= 2 )`, 'Group and filter inside the brackets.', 'EV']],
  ]),
  W('EXISTS', 'EXISTS is true when the inner query finds at least one row. The inner query can use the outer row.', 'WHERE EXISTS (SELECT 1 FROM innings)', 'WHERE EXISTS (SELECT 1 FROM innings v WHERE v.player_id = e.id)', 'Link the inner query to the outer row.', [
    ['Has any', (x) => [`Show the names of ${x.ents} that have at least one row in ${x.V}. Show each name once.`, `SELECT e.name FROM ${x.E} e WHERE EXISTS ( SELECT 1 FROM ${x.V} v WHERE v.${x.vfk} = e.id )`, 'EXISTS only checks if a row is there.', 'EV']],
    ['Has none', (x) => [`Show the names of ${x.ents} with no rows in ${x.V}. Use EXISTS.`, `SELECT e.name FROM ${x.E} e WHERE NOT EXISTS ( SELECT 1 FROM ${x.V} v WHERE v.${x.vfk} = e.id )`, 'Use NOT EXISTS.', 'EV']],
    ['Has a big one', (x) => [`Show the names of ${x.ents} that have a row in ${x.V} with ${x.amt} above ${x.m}. Show each name once.`, `SELECT e.name FROM ${x.E} e WHERE EXISTS ( SELECT 1 FROM ${x.V} v WHERE v.${x.vfk} = e.id AND v.${x.amt} > ${x.m} )`, 'Add the test inside the brackets.', 'EV']],
    ['Parents that have', (x) => [`Show the name of each ${x.dim} that has at least one ${x.ent} with ${x.n2} above ${x.b}.`, `SELECT d.name FROM ${x.D} d WHERE EXISTS ( SELECT 1 FROM ${x.E} e WHERE e.${x.fk} = d.id AND e.${x.n2} > ${x.b} )`, `Link ${x.E} to the outer ${x.dim}.`, 'ED']],
    ['Parents that have none', (x) => [`Show the name of each ${x.dim} that has no ${x.ent} whose ${x.cat} is ${x.c}. Include any ${x.dim} with no ${x.ents}.`, `SELECT d.name FROM ${x.D} d WHERE NOT EXISTS ( SELECT 1 FROM ${x.E} e WHERE e.${x.fk} = d.id AND e.${x.cat} = '${x.c}' )`, 'NOT EXISTS with a test inside.', 'ED']],
  ]),
  W('Correlated subqueries', 'The inner query can use a column of the outer row. It then runs again for each row.', 'WHERE s.role = role', 'WHERE s.role = e.role', 'Say which table each column comes from.', [
    ['Above own group', (x) => [`Show the names of ${x.ents} with ${x.n2} above the average of ${x.ep} own ${x.cat}.`, `SELECT e.name FROM ${x.E} e WHERE e.${x.n2} > ( SELECT AVG(s.${x.n2}) FROM ${x.E} s WHERE s.${x.cat} = e.${x.cat} )`, `The average is worked out for the same ${x.cat}.`, 'E']],
    ['Best of each group', (x) => [`Show the ${x.cat} and name of the ${x.ent} with the highest ${x.n2} in each ${x.cat}.`, `SELECT e.${x.cat}, e.name FROM ${x.E} e WHERE e.${x.n2} = ( SELECT MAX(s.${x.n2}) FROM ${x.E} s WHERE s.${x.cat} = e.${x.cat} )`, 'Compare with the highest of the same group.', 'E']],
    ['Count inside SELECT', (x) => [`Show every ${x.ent} name and the number of rows ${x.eh} in ${x.V}, with 0 for none. Use a subquery in SELECT.`, `SELECT e.name, ( SELECT COUNT(*) FROM ${x.V} v WHERE v.${x.vfk} = e.id ) FROM ${x.E} e`, 'COUNT(*) gives 0 when nothing matches.', 'EV']],
    ['Best row for each id', (x) => [`From ${x.V}, show the ${x.vfk}, id and ${x.amt} of the row with the highest ${x.amt} for each ${x.vfk}.`, `SELECT v.${x.vfk}, v.id, v.${x.amt} FROM ${x.V} v WHERE v.${x.amt} = ( SELECT MAX(s.${x.amt}) FROM ${x.V} s WHERE s.${x.vfk} = v.${x.vfk} )`, 'Use two short names for the same table.', 'V']],
    ['How many are higher', (x) => [`Show each ${x.ent}'s name and how many ${x.ents} have a higher ${x.n2}.`, `SELECT e.name, ( SELECT COUNT(*) FROM ${x.E} s WHERE s.${x.n2} > e.${x.n2} ) FROM ${x.E} e`, 'Count the rows that beat this row.', 'E']],
  ]),
  W('Subqueries in FROM', 'A subquery in FROM works like a small table. Give it a short name, and use AS to name its columns.', 'FROM (SELECT SUM(runs) FROM players)', 'FROM (SELECT SUM(runs) AS total FROM players) t', 'Name the column and the subquery so you can use them.', [
    ['Average of totals', (x) => [`Find the total ${x.amt} of each ${x.vfk} in ${x.V}. Then show the average of those totals. Do not round.`, `SELECT AVG(t.total) FROM ( SELECT SUM(${x.amt}) AS total FROM ${x.V} GROUP BY ${x.vfk} ) t`, 'First the totals, then their average.', 'V']],
    ['Highest count', (x) => [`Count the rows of each ${x.vfk} in ${x.V}. What is the highest count?`, `SELECT MAX(t.n) FROM ( SELECT COUNT(*) AS n FROM ${x.V} GROUP BY ${x.vfk} ) t`, 'Count inside, MAX outside.', 'V']],
    ['Filter totals', (x) => [`Show each ${x.cat} and total ${x.n2} where the total is above ${x.sb}. Use a subquery in FROM.`, `SELECT t.${x.cat}, t.total FROM ( SELECT ${x.cat}, SUM(${x.n2}) AS total FROM ${x.E} GROUP BY ${x.cat} ) t WHERE t.total > ${x.sb}`, 'Outside, the total is a normal column, so WHERE works.', 'E']],
    ['Join to totals', (x) => [`Show each ${x.ent} name with ${x.ep} ${x.n2} and total ${x.amt} from ${x.V}. Skip any ${x.ent} with no rows there.`, `SELECT e.name, e.${x.n2}, t.total FROM ${x.E} e JOIN ( SELECT ${x.vfk}, SUM(${x.amt}) AS total FROM ${x.V} GROUP BY ${x.vfk} ) t ON t.${x.vfk} = e.id`, 'Join the table to the subquery.', 'EV']],
    ['Average group size', (x) => [`Count the ${x.ents} of each ${x.fk} in the ${x.E} table. Then show the average and the highest of those counts. Do not round.`, `SELECT AVG(t.n), MAX(t.n) FROM ( SELECT COUNT(*) AS n FROM ${x.E} GROUP BY ${x.fk} ) t`, 'Use two totals on the subquery.', 'E']],
  ]),
  // ---------- Master
  W('WITH', 'WITH gives a subquery a name before the main query. It makes long SQL easier to read.', 'WITH t (SELECT ...) SELECT * FROM t', 'WITH t AS (SELECT ...) SELECT * FROM t', 'AS is needed after the name.', [
    ['Totals first', (x) => [`Show each ${x.vfk} and total ${x.amt} from ${x.V} where the total is above ${x.sm}. Use WITH.`, `WITH t AS ( SELECT ${x.vfk}, SUM(${x.amt}) AS total FROM ${x.V} GROUP BY ${x.vfk} ) SELECT ${x.vfk}, total FROM t WHERE total > ${x.sm}`, 'Make the totals in WITH, then filter them.', 'V']],
    ['Average of totals', (x) => [`Find the total ${x.n2} of each ${x.cat}. Then show the average of those totals. Use WITH. Do not round.`, `WITH t AS ( SELECT ${x.cat}, SUM(${x.n2}) AS total FROM ${x.E} GROUP BY ${x.cat} ) SELECT AVG(total) FROM t`, 'Two steps, one query.', 'E']],
    ['Compare with the group', (x) => [`Show the names of ${x.ents} with ${x.n2} above the average of ${x.ep} own ${x.cat}. Use WITH.`, `WITH g AS ( SELECT ${x.cat}, AVG(${x.n2}) AS av FROM ${x.E} GROUP BY ${x.cat} ) SELECT e.name FROM ${x.E} e JOIN g ON g.${x.cat} = e.${x.cat} WHERE e.${x.n2} > g.av`, 'Make the group averages, then join to them.', 'E']],
    ['Filter first', (x) => [`Use only ${x.ents} with ${x.n2} above ${x.lo}. Show each ${x.dim} name with its number of such ${x.ents}. Skip any ${x.dim} with none. Use WITH.`.replace('with its number', `and the number`), `WITH s AS ( SELECT ${x.fk} FROM ${x.E} WHERE ${x.n2} > ${x.lo} ) SELECT d.name, COUNT(*) FROM ${x.D} d JOIN s ON s.${x.fk} = d.id GROUP BY d.name`, 'Pick the rows in WITH, then join and count.', 'ED']],
    ['Names for totals', (x) => [`Show the ${x.ent} name and total ${x.amt} from ${x.V}, highest total first. Skip any ${x.ent} with no rows. Use WITH.`, `WITH t AS ( SELECT ${x.vfk}, SUM(${x.amt}) AS total FROM ${x.V} GROUP BY ${x.vfk} ) SELECT e.name, t.total FROM t JOIN ${x.E} e ON e.id = t.${x.vfk} ORDER BY t.total DESC`, 'Totals in WITH, names from a JOIN.', 'EV', o('#2')]],
  ]),
  W('Several WITH steps', 'One WITH can hold many steps, separated by commas. A later step can use an earlier one.', 'WITH a AS (...) WITH b AS (...)', 'WITH a AS (...), b AS (...)', 'Write WITH only once.', [
    ['Above the average total', (x) => [`Find the total ${x.amt} of each ${x.vfk} in ${x.V}. Show each ${x.vfk} whose total is above the average of all those totals.`, `WITH t AS ( SELECT ${x.vfk}, SUM(${x.amt}) AS total FROM ${x.V} GROUP BY ${x.vfk} ), a AS ( SELECT AVG(total) AS av FROM t ) SELECT t.${x.vfk} FROM t JOIN a ON t.total > a.av`, 'Step 1 totals, step 2 their average.', 'V']],
    ['Two counts side by side', (x) => [`Show one row with the number of ${x.ents}, then the number of rows in ${x.V}.`, `WITH a AS ( SELECT COUNT(*) AS n FROM ${x.E} ), b AS ( SELECT COUNT(*) AS n FROM ${x.V} ) SELECT a.n, b.n FROM a JOIN b`, 'Each step gives one number.', 'EV']],
    ['Names above average', (x) => [`Show the names of ${x.ents} whose total ${x.amt} in ${x.V} is above the average total. Skip ${x.ents} with no rows, and leave them out of the average.`, `WITH t AS ( SELECT ${x.vfk}, SUM(${x.amt}) AS total FROM ${x.V} GROUP BY ${x.vfk} ), a AS ( SELECT AVG(total) AS av FROM t ) SELECT e.name FROM t JOIN a ON t.total > a.av JOIN ${x.E} e ON e.id = t.${x.vfk}`, 'Totals, average, then names.', 'EV']],
    ['Best parent', (x) => [`Show the name and total ${x.n2} of the ${x.dim} whose ${x.ents} have the highest total ${x.n2}.`, `WITH t AS ( SELECT ${x.fk}, SUM(${x.n2}) AS total FROM ${x.E} GROUP BY ${x.fk} ), m AS ( SELECT MAX(total) AS best FROM t ) SELECT d.name, t.total FROM t JOIN m ON t.total = m.best JOIN ${x.D} d ON d.id = t.${x.fk}`, 'Totals, the highest one, then the name.', 'ED']],
    ['Two totals for each name', (x) => [`Show every ${x.ent} name with ${x.ep} number of rows in ${x.V} and ${x.ep} highest ${x.amt}. Use 0 for both when there are none.`, `WITH c AS ( SELECT ${x.vfk}, COUNT(*) AS n, MAX(${x.amt}) AS best FROM ${x.V} GROUP BY ${x.vfk} ) SELECT e.name, COALESCE(c.n, 0), COALESCE(c.best, 0) FROM ${x.E} e LEFT JOIN c ON c.${x.vfk} = e.id`, 'LEFT JOIN keeps every name, COALESCE fills the gaps.', 'EV']],
  ]),
  W('UNION, INTERSECT, EXCEPT', 'These work on whole results. UNION adds two lists, INTERSECT keeps what is in both, EXCEPT removes the second from the first.', 'SELECT name, age ... UNION SELECT name ...', 'SELECT name ... UNION SELECT name ...', 'Both sides need the same number of columns.', [
    ['Add two lists', (x) => [`Make one list with all ${x.ent} names and all ${x.dim} names.`, `SELECT name FROM ${x.E} UNION SELECT name FROM ${x.D}`, 'UNION joins two results and removes repeats.', 'ED']],
    ['Keep repeats', (x) => [`Make one list with every ${x.fk} from ${x.E}, followed by every id from ${x.D}. Keep repeats.`, `SELECT ${x.fk} FROM ${x.E} UNION ALL SELECT id FROM ${x.D}`, 'UNION ALL keeps repeats.', 'ED']],
    ['In both', (x) => [`Show each ${x.fk} that has a ${x.ent} with ${x.n2} above ${x.b} and also has a ${x.ent} whose ${x.cat} is ${x.c}. They can be different ${x.ents}.`, `SELECT ${x.fk} FROM ${x.E} WHERE ${x.n2} > ${x.b} INTERSECT SELECT ${x.fk} FROM ${x.E} WHERE ${x.cat} = '${x.c}'`, 'INTERSECT keeps values found in both.', 'E']],
    ['In the first only', (x) => [`Show each id from ${x.E} that is not in the ${x.vfk} column of ${x.V}. Use EXCEPT.`, `SELECT id FROM ${x.E} EXCEPT SELECT ${x.vfk} FROM ${x.V}`, 'EXCEPT removes the second list.', 'EV']],
    ['Label each side', (x) => [`Make one list of ${x.ents} with ${x.n2} above ${x.hi2} labelled Top and ${x.ents} with ${x.n2} below ${x.lo2} labelled Bottom. Show the name and the label.`, `SELECT name, 'Top' FROM ${x.E} WHERE ${x.n2} > ${x.hi2} UNION SELECT name, 'Bottom' FROM ${x.E} WHERE ${x.n2} < ${x.lo2}`, 'Write the label as text in each SELECT.', 'E']],
  ]),
  W('Conditional totals', 'Put CASE inside SUM to count or add only some rows, without losing the other groups.', "COUNT(CASE WHEN runs > 50 THEN 1 ELSE 0 END)", "SUM(CASE WHEN runs > 50 THEN 1 ELSE 0 END)", 'COUNT also counts the zeros. SUM adds only the ones.', [
    ['Count some rows', (x) => [`Show one row with the number of ${x.ents} with ${x.n2} above ${x.b}, then the number of all ${x.ents}.`, `SELECT SUM(CASE WHEN ${x.n2} > ${x.b} THEN 1 ELSE 0 END), COUNT(*) FROM ${x.E}`, 'Add 1 for a match and 0 for the rest.', 'E', { cols: true }]],
    ['Count some in each group', (x) => [`Show each ${x.cat} and how many of its ${x.ents} have ${x.n2} above ${x.b}, with 0 for none.`, `SELECT ${x.cat}, SUM(CASE WHEN ${x.n2} > ${x.b} THEN 1 ELSE 0 END) FROM ${x.E} GROUP BY ${x.cat}`, 'WHERE would drop groups with none.', 'E']],
    ['Two sides', (x) => [`Show each ${x.fk} with its number of ${x.ents} whose ${x.cat} is ${x.c}, then its number of other ${x.ents}.`, `SELECT ${x.fk}, SUM(CASE WHEN ${x.cat} = '${x.c}' THEN 1 ELSE 0 END), SUM(CASE WHEN ${x.cat} <> '${x.c}' THEN 1 ELSE 0 END) FROM ${x.E} GROUP BY ${x.fk}`, 'Use two CASE totals.', 'E', { cols: true }]],
    ['Add some amounts', (x) => [`From ${x.V}, show each ${x.vfk} with the total of its ${x.amt} values above ${x.m}, with 0 for none.`, `SELECT ${x.vfk}, SUM(CASE WHEN ${x.amt} > ${x.m} THEN ${x.amt} ELSE 0 END) FROM ${x.V} GROUP BY ${x.vfk}`, 'Add the amount, not 1.', 'V']],
    ['With names', (x) => [`Show each ${x.dim} name and how many of ${x.dp} ${x.ents} have ${x.n2} above ${x.b}. Use 0 for none, and skip any ${x.dim} with no ${x.ents}.`, `SELECT d.name, SUM(CASE WHEN e.${x.n2} > ${x.b} THEN 1 ELSE 0 END) FROM ${x.D} d JOIN ${x.E} e ON e.${x.fk} = d.id GROUP BY d.name`, 'JOIN, GROUP BY, then the CASE total.', 'ED']],
  ]),
  W('Ranking', 'A window function works across rows but keeps every row. RANK() OVER (ORDER BY ...) gives each row a position.', 'RANK() ORDER BY runs DESC', 'RANK() OVER (ORDER BY runs DESC)', 'The sort goes inside OVER ( ).', [
    ['Position', (x) => [`Show each ${x.ent} name and position by ${x.n2}, where 1 is the highest.`, `SELECT name, RANK() OVER ( ORDER BY ${x.n2} DESC ) FROM ${x.E}`, 'Use RANK() with DESC.', 'E']],
    ['Number the rows', (x) => [`Number all ${x.ents} from 1 by name from A to Z. Show the number and the name.`, `SELECT ROW_NUMBER() OVER ( ORDER BY name ), name FROM ${x.E}`, 'ROW_NUMBER() counts 1, 2, 3.', 'E']],
    ['Equal positions', (x) => [`Show each ${x.ent} name and position by ${x.n1}, where 1 is the highest. Equal values share a position, and no number is skipped.`, `SELECT name, DENSE_RANK() OVER ( ORDER BY ${x.n1} DESC ) FROM ${x.E}`, 'DENSE_RANK() does not skip numbers after a tie.', 'E']],
    ['Keep the top', (x) => [`Show the names of the ${x.ents} in positions 1 to ${x.k3} by ${x.n2}, where 1 is the highest. Use RANK.`, `SELECT t.name FROM ( SELECT name, RANK() OVER ( ORDER BY ${x.n2} DESC ) AS pos FROM ${x.E} ) t WHERE t.pos <= ${x.k3}`, 'Rank inside a subquery, filter outside.', 'E']],
    ['Rank totals', (x) => [`From ${x.V}, show each ${x.vfk}, its total ${x.amt} and its position by that total, where 1 is the highest.`, `SELECT ${x.vfk}, SUM(${x.amt}), RANK() OVER ( ORDER BY SUM(${x.amt}) DESC ) FROM ${x.V} GROUP BY ${x.vfk}`, 'The rank runs after GROUP BY.', 'V']],
  ]),
  // ---------- Legend
  W('PARTITION BY', 'PARTITION BY splits the rows into groups for the window function, but still keeps every row.', 'OVER (GROUP BY role)', 'OVER (PARTITION BY role)', 'Inside OVER, the word is PARTITION BY.', [
    ['Group value on each row', (x) => [`Show each ${x.ent} name, ${x.n2} and the highest ${x.n2} in ${x.ep} ${x.cat}.`, `SELECT name, ${x.n2}, MAX(${x.n2}) OVER ( PARTITION BY ${x.cat} ) FROM ${x.E}`, `MAX starts again for each ${x.cat}.`, 'E', { cols: true }]],
    ['Position in a group', (x) => [`Show each ${x.ent}'s ${x.cat}, name and position by ${x.n2} inside ${x.ep} ${x.cat}, where 1 is the highest.`, `SELECT ${x.cat}, name, RANK() OVER ( PARTITION BY ${x.cat} ORDER BY ${x.n2} DESC ) FROM ${x.E}`, 'PARTITION BY, then ORDER BY.', 'E']],
    ['Group average', (x) => [`Show each ${x.ent} name and the average ${x.n2} of ${x.ep} ${x.cat}. Do not round.`, `SELECT name, AVG(${x.n2}) OVER ( PARTITION BY ${x.cat} ) FROM ${x.E}`, 'AVG over each group.', 'E']],
    ['Group size', (x) => [`Show each ${x.ent} name and how many ${x.ents} share ${x.ep} ${x.fk}, counting itself.`, `SELECT name, COUNT(*) OVER ( PARTITION BY ${x.fk} ) FROM ${x.E}`, 'COUNT(*) OVER keeps every row.', 'E']],
    ['Gap to the best', (x) => [`Show each ${x.ent} name and how far ${x.ep} ${x.n2} is below the highest in ${x.ep} ${x.cat}.`, `SELECT name, MAX(${x.n2}) OVER ( PARTITION BY ${x.cat} ) - ${x.n2} FROM ${x.E}`, 'Group highest minus the row value.', 'E']],
  ]),
  W('Running totals', 'SUM with ORDER BY inside OVER adds up row by row.', 'SUM(score) OVER ()', 'SUM(score) OVER (ORDER BY id)', 'Without ORDER BY you get the full total on every row.', [
    ['Running total', (x) => [`Show each id and ${x.amt} from ${x.V} with a running total of ${x.amt}, in id order.`, `SELECT id, ${x.amt}, SUM(${x.amt}) OVER ( ORDER BY id ) FROM ${x.V}`, 'ORDER BY id inside OVER.', 'V']],
    ['Running total for each id', (x) => [`Show each id, ${x.vfk} and the running total of ${x.amt} for that ${x.vfk}, in id order.`, `SELECT id, ${x.vfk}, SUM(${x.amt}) OVER ( PARTITION BY ${x.vfk} ORDER BY id ) FROM ${x.V}`, 'Add PARTITION BY.', 'V']],
    ['Best so far', (x) => [`Show each id from ${x.V} with the highest ${x.amt} seen up to and including that row, in id order.`, `SELECT id, MAX(${x.amt}) OVER ( ORDER BY id ) FROM ${x.V}`, 'MAX also works row by row.', 'V']],
    ['Count so far', (x) => [`Show each id and ${x.vfk} from ${x.V} with which row it is for that ${x.vfk} (1, 2, 3...), in id order.`, `SELECT id, ${x.vfk}, COUNT(*) OVER ( PARTITION BY ${x.vfk} ORDER BY id ) FROM ${x.V}`, 'COUNT(*) row by row in each group.', 'V', { cols: true }]],
    ['Last three rows', (x) => [`Show each id from ${x.V} with the total ${x.amt} of that row and up to 2 rows before it, in id order.`, `SELECT id, SUM(${x.amt}) OVER ( ORDER BY id ROWS BETWEEN 2 PRECEDING AND CURRENT ROW ) FROM ${x.V}`, 'ROWS BETWEEN 2 PRECEDING AND CURRENT ROW.', 'V']],
  ]),
  W('LAG and LEAD', 'LAG reads the row before, and LEAD reads the row after.', 'LAG(score) FROM innings', 'LAG(score) OVER (ORDER BY id) FROM innings', 'Without OVER, SQL does not know which row is before.', [
    ['Row before', (x) => [`Show each id and ${x.amt} from ${x.V} with the ${x.amt} of the row before it, in id order.`, `SELECT id, ${x.amt}, LAG( ${x.amt} ) OVER ( ORDER BY id ) FROM ${x.V}`, 'The first row gets NULL.', 'V', { cols: true }]],
    ['Row after', (x) => [`Show each id and ${x.amt} from ${x.V} with the ${x.amt} of the row after it, in id order.`, `SELECT id, ${x.amt}, LEAD( ${x.amt} ) OVER ( ORDER BY id ) FROM ${x.V}`, 'The last row gets NULL.', 'V', { cols: true }]],
    ['Change', (x) => [`Show each id from ${x.V} with its ${x.amt} minus the ${x.amt} of the row before it, in id order.`, `SELECT id, ${x.amt} - LAG( ${x.amt} ) OVER ( ORDER BY id ) FROM ${x.V}`, 'Subtract LAG from the value.', 'V']],
    ['Before, for the same id', (x) => [`Show each id, ${x.vfk} and ${x.amt} from ${x.V} with the ${x.amt} of the previous row of the same ${x.vfk}, in id order.`, `SELECT id, ${x.vfk}, ${x.amt}, LAG( ${x.amt} ) OVER ( PARTITION BY ${x.vfk} ORDER BY id ) FROM ${x.V}`, 'Add PARTITION BY.', 'V', { cols: true }]],
    ['Rows that went up', (x) => [`Show the id of each row in ${x.V} whose ${x.amt} is higher than the row before it, in id order.`, `SELECT t.id FROM ( SELECT id, ${x.amt}, LAG( ${x.amt} ) OVER ( ORDER BY id ) AS prev FROM ${x.V} ) t WHERE t.${x.amt} > t.prev`, 'LAG inside a subquery, then compare outside.', 'V']],
  ]),
  W('Top of each group', 'Number the rows inside each group, then keep the first ones. This question is common in job interviews.', 'WHERE ROW_NUMBER() OVER (...) = 1', 'SELECT ... FROM (SELECT ..., ROW_NUMBER() ... AS pos ...) t WHERE t.pos = 1', 'WHERE cannot use a window function directly.', [
    ['Best of each group', (x) => [`Show the ${x.cat} and name of the ${x.ent} with the highest ${x.n2} in each ${x.cat}. Use ROW_NUMBER.`, `SELECT t.${x.cat}, t.name FROM ( SELECT ${x.cat}, name, ROW_NUMBER() OVER ( PARTITION BY ${x.cat} ORDER BY ${x.n2} DESC ) AS pos FROM ${x.E} ) t WHERE t.pos = 1`, 'Keep position 1.', 'E']],
    ['Top two of each group', (x) => [`Show the ${x.cat} and name of the top 2 ${x.ents} by ${x.n2} in each ${x.cat}.`, `SELECT t.${x.cat}, t.name FROM ( SELECT ${x.cat}, name, ROW_NUMBER() OVER ( PARTITION BY ${x.cat} ORDER BY ${x.n2} DESC ) AS pos FROM ${x.E} ) t WHERE t.pos <= 2`, 'Keep positions 1 and 2.', 'E']],
    ['Latest row for each id', (x) => [`From ${x.V}, show the ${x.vfk}, ${x.day} and ${x.amt} of the latest row of each ${x.vfk}.`, `SELECT t.${x.vfk}, t.${x.day}, t.${x.amt} FROM ( SELECT ${x.vfk}, ${x.day}, ${x.amt}, ROW_NUMBER() OVER ( PARTITION BY ${x.vfk} ORDER BY ${x.day} DESC ) AS pos FROM ${x.V} ) t WHERE t.pos = 1`, 'Sort by date, latest first.', 'V']],
    ['Share of the total', (x) => [`Show each ${x.ent} name and ${x.ep} ${x.n2} as a percent of the total ${x.n2} of all ${x.ents}. Do not round.`, `SELECT name, ${x.n2} * 100.0 / SUM(${x.n2}) OVER () FROM ${x.E}`, 'Multiply by 100.0 so you keep the decimals.', 'E']],
    ['Share of the group', (x) => [`Show each ${x.ent} name and ${x.ep} ${x.n2} as a percent of the total ${x.n2} of ${x.ep} ${x.cat}. Do not round.`, `SELECT name, ${x.n2} * 100.0 / SUM(${x.n2}) OVER ( PARTITION BY ${x.cat} ) FROM ${x.E}`, 'Use the group total with PARTITION BY.', 'E']],
  ]),
  W('Legend challenge', 'These questions mix everything. Work in this order: join, filter rows, group, filter groups, then sort.', 'Writing the whole query at once', 'Building it one step at a time', 'Run the first part, check it, then add the next part.', [
    ['Join, filter and sort', (x, r) => mixTemplate(x, r, true, [0, 7])],
    ['Join, filter and group', (x, r) => mixTemplate(x, r, true, [1, 2])],
    ['Groups across tables', (x, r) => mixTemplate(x, r, true, [3])],
    ['Filters with subqueries', (x, r) => mixTemplate(x, r, true, [4, 6])],
    ['Rank with filters', (x, r) => mixTemplate(x, r, true, [5, 8])],
  ]),
];

// Mixes built from parts, for the last world and for every world after level 500.
export function mixTemplate(x, rng, hard, only) {
  const pick = (a) => a[Math.floor(rng() * a.length)];
  const conds = [
    [`${x.n1} above ${x.a0}`, `e.${x.n1} > ${x.a0}`], [`${x.n1} of ${x.a} or less`, `e.${x.n1} <= ${x.a}`],
    [`${x.n2} above ${x.lo}`, `e.${x.n2} > ${x.lo}`], [`${x.n2} below ${x.hi}`, `e.${x.n2} < ${x.hi}`],
    [`${x.cat} other than ${x.c}`, `e.${x.cat} <> '${x.c}'`], [`${x.cat} of ${x.c} or ${x.c2}`, `e.${x.cat} IN ('${x.c}', '${x.c2}')`],
  ];
  const i = Math.floor(rng() * conds.length); let j = Math.floor(rng() * conds.length);
  while (Math.floor(i / 2) === Math.floor(j / 2)) j = Math.floor(rng() * conds.length);
  const used = hard && rng() < 0.6 ? [conds[i], conds[j]] : [conds[i]];
  const words = used.map((c) => c[0]).join(' and '), sql = used.map((c) => c[1]).join(' AND ');
  const dj = `JOIN ${x.D} d ON d.id = e.${x.fk}`, vj = `JOIN ${x.V} v ON v.${x.vfk} = e.id`;
  const agg = pick([['total', 'SUM', ''], ['average', 'AVG', ' Do not round.'], ['highest', 'MAX', '']]);
  const h = 'Go step by step: join, filter rows, group, filter groups, then sort.';
  const forms = [
    () => [`For ${x.ents} with ${words}, show the ${x.ent} name, the ${x.dim} name and the ${x.n2}, highest ${x.n2} first.`, `SELECT e.name, d.name, e.${x.n2} FROM ${x.E} e ${dj} WHERE ${sql} ORDER BY e.${x.n2} DESC`, h, 'ED', o('#3')],
    () => [`Use only ${x.ents} with ${words}. Show each ${x.dim} name with the number of ${x.ents} and ${agg[0]} ${x.n2}. Skip any ${x.dim} with none.${agg[2]}`, `SELECT d.name, COUNT(*), ${agg[1]}(e.${x.n2}) FROM ${x.E} e ${dj} WHERE ${sql} GROUP BY d.name`, h, 'ED'],
    () => [`Use only ${x.ents} with ${words}. Show each ${x.ent} name and ${agg[0]} ${x.amt} from ${x.V}, highest first. Skip any ${x.ent} with no rows there.${agg[2]}`, `SELECT e.name, ${agg[1]}(v.${x.amt}) FROM ${x.E} e ${vj} WHERE ${sql} GROUP BY e.name ORDER BY ${agg[1]}(v.${x.amt}) DESC`, h, 'EV', o('#2')],
    () => [`Use only ${x.ents} with ${words}. Show each ${x.dim} name whose total ${x.amt} from ${x.V} is above ${x.sm}, with that total.`, `SELECT d.name, SUM(v.${x.amt}) FROM ${x.E} e ${dj} ${vj} WHERE ${sql} GROUP BY d.name HAVING SUM(v.${x.amt}) > ${x.sm}`, h, 'EDV'],
    () => [`Show the names of ${x.ents} with ${words}, and with ${x.n2} above the average of all ${x.ents}.`, `SELECT e.name FROM ${x.E} e WHERE ${sql} AND e.${x.n2} > ( SELECT AVG(${x.n2}) FROM ${x.E} )`, 'The average needs its own query inside brackets.', 'E'],
    () => [`Use only ${x.ents} with ${words}. Show the ${x.cat}, name and position by ${x.n2} inside each ${x.cat}, where 1 is the highest.`, `SELECT e.${x.cat}, e.name, RANK() OVER ( PARTITION BY e.${x.cat} ORDER BY e.${x.n2} DESC ) FROM ${x.E} e WHERE ${sql}`, 'WHERE runs before the window function.', 'E'],
    () => [`Show the names of ${x.ents} with ${words} that have no row in ${x.V} with ${x.amt} above ${x.m}.`, `SELECT e.name FROM ${x.E} e WHERE ${sql} AND e.id NOT IN ( SELECT ${x.vfk} FROM ${x.V} WHERE ${x.amt} > ${x.m} )`, 'Use NOT IN with a query inside brackets.', 'EV'],
    () => [`Show the ${x.ent} name and ${x.dim} ${x.attr} for ${x.ents} with ${words} whose ${x.dim} is not ${x.d}. Sort by ${x.ent} name from A to Z.`, `SELECT e.name, d.${x.attr} FROM ${x.E} e ${dj} WHERE ${sql} AND d.name <> '${x.d}' ORDER BY e.name`, h, 'ED', o('#1')],
    () => [`Use only ${x.ents} with ${words}. Show each ${x.dim} name, the total ${x.n2} of those ${x.ents} and its position by that total, where 1 is the highest. Skip any ${x.dim} with none.`, `SELECT d.name, SUM(e.${x.n2}), RANK() OVER ( ORDER BY SUM(e.${x.n2}) DESC ) FROM ${x.E} e ${dj} WHERE ${sql} GROUP BY d.name`, 'A window function can rank grouped totals.', 'ED'],
  ];
  return forms[only ? pick(only) : Math.floor(rng() * forms.length)]();
}
