"""DSA topics in learning order, a bank of well known practice problems per
topic, and what each salary level usually asks for. Practice questions are
always picked from this bank by code, so the AI can never invent a problem."""

# (topic, one line on what to learn)
TOPICS = [
    ("complexity", "Big-O for time and space; how to count loops and recursion"),
    ("arrays", "traversal, prefix sums, in-place updates, Kadane's idea"),
    ("strings", "frequency counts, palindromes, substring problems"),
    ("hashing", "hash maps and sets for O(1) lookups, counting, grouping"),
    ("sorting", "built-in sort, merge sort idea, sorting with custom keys"),
    ("two pointers", "left/right pointers on sorted data, partitioning"),
    ("sliding window", "fixed and variable windows over arrays and strings"),
    ("binary search", "classic search, search on the answer, rotated arrays"),
    ("recursion", "base case, call stack, turning loops into recursion"),
    ("linked list", "reverse, cycle detection, fast and slow pointers, merge"),
    ("stack", "matching brackets, monotonic stack, expression evaluation"),
    ("queue", "queue and deque, BFS idea, sliding window maximum"),
    ("trees", "DFS and BFS traversals, depth, paths, lowest common ancestor"),
    ("bst", "BST property, validate, insert, kth smallest"),
    ("heap", "priority queue, top K problems, running median"),
    ("backtracking", "subsets, permutations, combinations, pruning"),
    ("graphs", "BFS, DFS, connected components, topological sort, shortest path"),
    ("dynamic programming", "1D and 2D states, memoization, knapsack, subsequences"),
    ("greedy", "local choice proofs, intervals, scheduling"),
    ("intervals", "merge, insert, overlap counting, meeting rooms"),
    ("trie", "prefix tree for dictionary and prefix problems"),
    ("bit manipulation", "XOR tricks, masks, counting set bits"),
]
TOPIC_NAMES = [t for t, _ in TOPICS]
TOPIC_NOTE = dict(TOPICS)

E, M, H = "easy", "medium", "hard"
BANK = {
    "arrays": [("Best Time to Buy and Sell Stock", E), ("Move Zeroes", E), ("Contains Duplicate", E),
               ("Maximum Subarray", M), ("Product of Array Except Self", M), ("Rotate Array", M)],
    "strings": [("Valid Palindrome", E), ("Reverse String", E), ("Longest Common Prefix", E),
                ("Group Anagrams", M), ("Longest Palindromic Substring", M)],
    "hashing": [("Two Sum", E), ("Valid Anagram", E), ("Group Anagrams", M),
                ("Top K Frequent Elements", M), ("Longest Consecutive Sequence", M)],
    "sorting": [("Merge Sorted Array", E), ("Sort Colors", M), ("Kth Largest Element in an Array", M),
                ("Merge Intervals", M)],
    "two pointers": [("Valid Palindrome", E), ("Two Sum II - Input Array Is Sorted", M), ("3Sum", M),
                     ("Container With Most Water", M), ("Trapping Rain Water", H)],
    "sliding window": [("Best Time to Buy and Sell Stock", E), ("Longest Substring Without Repeating Characters", M),
                       ("Minimum Size Subarray Sum", M), ("Longest Repeating Character Replacement", M),
                       ("Minimum Window Substring", H)],
    "binary search": [("Binary Search", E), ("Search Insert Position", E),
                      ("Find Minimum in Rotated Sorted Array", M), ("Search in Rotated Sorted Array", M),
                      ("Koko Eating Bananas", M), ("Median of Two Sorted Arrays", H)],
    "recursion": [("Fibonacci Number", E), ("Pow(x, n)", M), ("Generate Parentheses", M), ("Subsets", M)],
    "linked list": [("Reverse Linked List", E), ("Merge Two Sorted Lists", E), ("Linked List Cycle", E),
                    ("Remove Nth Node From End of List", M), ("Reorder List", M), ("Merge k Sorted Lists", H)],
    "stack": [("Valid Parentheses", E), ("Min Stack", M), ("Daily Temperatures", M),
              ("Evaluate Reverse Polish Notation", M), ("Largest Rectangle in Histogram", H)],
    "queue": [("Implement Queue using Stacks", E), ("Number of Recent Calls", E), ("Rotting Oranges", M),
              ("Sliding Window Maximum", H)],
    "trees": [("Maximum Depth of Binary Tree", E), ("Invert Binary Tree", E), ("Same Tree", E),
              ("Binary Tree Level Order Traversal", M), ("Lowest Common Ancestor of a Binary Tree", M),
              ("Binary Tree Maximum Path Sum", H)],
    "bst": [("Convert Sorted Array to Binary Search Tree", E), ("Validate Binary Search Tree", M),
            ("Kth Smallest Element in a BST", M), ("Lowest Common Ancestor of a Binary Search Tree", M)],
    "heap": [("Kth Largest Element in a Stream", E), ("Last Stone Weight", E), ("K Closest Points to Origin", M),
             ("Top K Frequent Elements", M), ("Find Median from Data Stream", H)],
    "backtracking": [("Subsets", M), ("Permutations", M), ("Combination Sum", M), ("Word Search", M),
                     ("N-Queens", H)],
    "graphs": [("Find if Path Exists in Graph", E), ("Number of Islands", M), ("Clone Graph", M),
               ("Course Schedule", M), ("Pacific Atlantic Water Flow", M), ("Word Ladder", H)],
    "dynamic programming": [("Climbing Stairs", E), ("House Robber", M), ("Coin Change", M),
                            ("Longest Increasing Subsequence", M), ("Longest Common Subsequence", M),
                            ("Word Break", M), ("Edit Distance", H)],
    "greedy": [("Assign Cookies", E), ("Jump Game", M), ("Gas Station", M), ("Partition Labels", M)],
    "intervals": [("Meeting Rooms", E), ("Merge Intervals", M), ("Insert Interval", M),
                  ("Non-overlapping Intervals", M), ("Meeting Rooms II", M)],
    "trie": [("Implement Trie (Prefix Tree)", M), ("Design Add and Search Words Data Structure", M),
             ("Word Search II", H)],
    "bit manipulation": [("Single Number", E), ("Number of 1 Bits", E), ("Counting Bits", E),
                         ("Missing Number", E), ("Reverse Bits", E)],
    "complexity": [],
}
RANK = {E: 0, M: 1, H: 2}
# which difficulties to try first for each level
PREFER = {"beginner": [E, M, H], "intermediate": [M, E, H], "advanced": [H, M, E]}


def pick_questions(topics, level="intermediate", per_topic=3, skip=()):
    """Real practice problems for the given topics, easiest sensible first."""
    out, seen = [], set(skip)
    for topic in topics:
        # "complexity" has no problems of its own, so it practises on array problems
        pool = BANK["arrays"] if topic == "complexity" else BANK.get(topic, [])
        order = {d: i for i, d in enumerate(PREFER.get(level, PREFER["intermediate"]))}
        picked = [p for p in sorted(pool, key=lambda p: order[p[1]]) if p[0] not in seen][:per_topic]
        picked.sort(key=lambda p: RANK[p[1]])
        for title, diff in picked:
            seen.add(title)
            out.append({"title": title, "topic": topic, "difficulty": diff})
    return out


# what each salary range usually needs (guide, not a promise)
def tier_for(lpa):
    if lpa <= 6:
        return {"key": "foundation", "label": "Foundation level",
                "dsa": ["complexity", "arrays", "strings", "hashing", "sorting", "recursion", "linked list", "stack"],
                "problems": 100, "extra_skills": [], "system_design": False}
    if lpa <= 12:
        return {"key": "solid", "label": "Solid service/product level",
                "dsa": TOPIC_NAMES[:15], "problems": 200,
                "extra_skills": ["testing"], "system_design": False}
    if lpa <= 20:
        return {"key": "product", "label": "Product company level",
                "dsa": TOPIC_NAMES[:21], "problems": 300,
                "extra_skills": ["system design", "docker", "testing"], "system_design": True}
    return {"key": "top", "label": "Top tier level",
            "dsa": TOPIC_NAMES, "problems": 400,
            "extra_skills": ["system design", "docker", "aws", "testing"], "system_design": True}
