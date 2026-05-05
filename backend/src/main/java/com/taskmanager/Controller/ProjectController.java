package com.taskmanager.Controller;

import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.taskmanager.entity.Project;
import com.taskmanager.repository.ProjectRepository;

@RestController
@RequestMapping("/admin/projects")
public class ProjectController {

    @Autowired
    private ProjectRepository repo;

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public Project create(@RequestBody Project project) {
        return repo.save(project);
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    public List<Project> getAll() {
        return repo.findAll();
    }
}