import type { PixelArt } from './types';

// Traced from Design.pdf, page 1, with one column wrapped onto each side so it fills
// the page edge to edge like the design's partly cut-off edge columns.
export const forest: PixelArt = {
    palette: ['#1b2a25', '#3d5a48', '#23392d'],
    rows: [
        'a.........................................................................a.',
        'a...................b.....................................................a.',
        'a..................cbb...............................a...................ca.',
        '...................cbb..............................caa.....................',
        'c.................ccbbb.............................caa...................c.',
        'c...................c..............................ccaaa................aac.',
        'a..................ccc...............................b..................aaa.',
        'a................bbbbbcc.......c....................abc.........b.........a.',
        'a........b.......bbcbccc......ccc.................caabccc......bbb......aaa.',
        'ab......cbb.......bcccc.......ccc.................caabccc......baa.....ccaab',
        'ab......cbb......ccaccca.....ccccc........b.........aac.......cbbaa....cccab',
        'b......cccbb....bccaacbaa......c.........bba......bbacccc.......b.......cbb.',
        'ba.......c.....bbbbaacbbaa...accbb.......baa.....bbbcccccc....bcccc....cccba',
        'aaa....cccbb.....bbbaabb....baaccbb.....cbaaa....bbbccaccc...bbbaccc..baaaaa',
        'caaa..bbbbbbb..bbbbaaabbcc..bbabbbb.......b.......bbccaac....baaaccc.cbbccca',
        'cb...cbbbbbaaaabbbcaabbbccc..bbbab......bbbcc....bbbcbaccb....cccac....bbccb',
        'baa....cccba..bbbbcacbbbccc.aaaaabc....baabccb..bbbbbbbccbb..ccccaaa..abbbba',
        'baccccccccccccbbabcacccabbbbaaaccbcccbbbaaaccbbbbaaccbbccbbbcccbcaaaaaaabbba',
        'baccccccccccccbaaacaaaaaabbbaaacccccccbbbbaaabbbbbaaccbccbbbcccbbbaaaabbbbba',
    ],
};

// Columns 74 and 75 repeat columns 0 and 1, so the forest loops every 74 columns. The
// tree centred on column 0 was cut off by the design's page edge, though: its right half
// only reaches columns 1 to 4. Each loop completes it by mirroring its left half,
// columns 69 to 73, in their place. Three loops side by side, about 4,300px at the home
// page's size, cover screens up to 4K; the page cuts off whatever is wider than the window.
const FOREST_LOOP = 74;
const rightHalf = (row: string): string => [...row.slice(69, 74)].reverse().join('');
const loop = (row: string): string => row[0] + rightHalf(row) + row.slice(5, FOREST_LOOP);
export const wideForest: PixelArt = {
    palette: forest.palette,
    rows: forest.rows.map((row) => loop(row).repeat(3)),
};

// Traced from Design.pdf, page 4, left panel.
export const redForestLeft: PixelArt = {
    palette: ['#2a130d', '#16130e'],
    rows: [
        '........................a....',
        '.......................baa...',
        '..a....................baa...',
        '.aaa..................bbaaa..',
        '.aaa....................b....',
        'baaaa..................bbb...',
        '..b..................aaaaabb.',
        '.bba.........a.......aababbb.',
        'abaaaa......baa.......abbbb..',
        'aaaaba......baa......bbbbbbb.',
        'bbbab......bbbaa....abbbbbabb',
        'bbbabb.......b.....aaaabbbaab',
    ],
};

// Traced from Design.pdf, page 4, right panel.
export const redForestRight: PixelArt = {
    palette: ['#16130e', '#2a130d'],
    rows: [
        '........................a....',
        '.......................aab...',
        '.......................abb...',
        '..a...................aabbb..',
        '.aaa....................a....',
        '.aaa...................aab...',
        'aaaaa................aaaabaa.',
        '..b..................aaaabaa.',
        '.aba.........b.........aab...',
        'aabaaa......bbb......aaaaaab.',
        'aabaaa......baa.....aaaaaaabb',
        '.aaa.......abbaa....aaaaababb',
        'baaaaa.......b.......abbabab.',
        'baaaaaa....baaaa....aaabbbaaa',
    ],
};
